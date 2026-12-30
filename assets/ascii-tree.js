(() => {
  const TARGET_MSK_MS = Date.parse("2027-01-01T00:00:00+03:00");

  const FONT_5X7 = {
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  };

  const CODE_CHARS = "01*+#:.^~/\\=";
  const FIRE_CHARS = "*+#.:o01";

  const GOAT_ART = [
    "  \\^/  ",
    " (\__/)",
    " (='.'=)",
    " (\")_(\")",
  ];

  function injectStyles() {
    if (document.getElementById("ascii-tree-styles")) return;
    const style = document.createElement("style");
    style.id = "ascii-tree-styles";
    style.textContent = `
      #ascii-tree-widget {
        width: 100%;
        max-width: 100%;
        margin: 0 auto 8px auto;
        background: transparent;
        border: none;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        position: relative;
      }
      #ascii-tree-canvas {
        display: block;
        width: 100%;
        height: auto;
        max-height: 75vh;
        cursor: pointer;
      }
      .ascii-hud {
        padding: 6px 0 2px 0;
        text-align: center;
        background: transparent;
      }
      .ascii-countdown {
        font-size: 14px;
        color: #f5c451;
        letter-spacing: 0.6px;
        margin-bottom: 6px;
        text-shadow: 0 0 10px rgba(245, 196, 81, 0.7);
      }
      .ascii-controls {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        justify-content: center;
      }
      .ascii-btn {
        appearance: none;
        border: 1px solid rgba(212, 175, 55, 0.55);
        background: rgba(13, 74, 48, 0.6);
        color: #fef3c7;
        font-family: inherit;
        font-size: 12px;
        padding: 7px 12px;
        border-radius: 10px;
        cursor: pointer;
      }
      .ascii-btn:active { transform: scale(0.96); }
    `;
    document.head.appendChild(style);
  }

  function mountWidget() {
    injectStyles();
    const widget = document.createElement("div");
    widget.id = "ascii-tree-widget";
    widget.innerHTML = `
      <canvas id="ascii-tree-canvas"></canvas>
      <div class="ascii-hud">
        <div class="ascii-countdown" id="ascii-countdown"></div>
        <div class="ascii-controls">
          <button type="button" class="ascii-btn" id="ascii-btn-rebuild">🔄 Пересобрать</button>
          <button type="button" class="ascii-btn" id="ascii-btn-firework">🎆 Салют</button>
          <button type="button" class="ascii-btn" id="ascii-btn-demo">⏱ Тест: 5 сек</button>
        </div>
      </div>
    `;

    const existingSvgs = Array.from(document.querySelectorAll("svg"));
    let targetSvg = null;
    let bestArea = 0;
    for (const svg of existingSvgs) {
      const rect = svg.getBoundingClientRect();
      const area = rect.width * rect.height;
      if (area > bestArea && rect.width >= 60 && rect.height >= 60) {
        bestArea = area;
        targetSvg = svg;
      }
    }

    if (targetSvg && targetSvg.parentNode) {
      targetSvg.style.display = "none";
      targetSvg.parentNode.insertBefore(widget, targetSvg);
    } else {
      const anchor = document.querySelector("#hero, header, section") || document.body;
      if (anchor) anchor.insertBefore(widget, anchor.firstChild);
    }

    startEngine(widget);
  }

  function startEngine(widget) {
    const canvas = widget.querySelector("#ascii-tree-canvas");
    const ctx = canvas.getContext("2d");
    const countdownEl = widget.querySelector("#ascii-countdown");
    const btnRebuild = widget.querySelector("#ascii-btn-rebuild");
    const btnFirework = widget.querySelector("#ascii-btn-firework");
    const btnDemo = widget.querySelector("#ascii-btn-demo");

    let COLS = 72;
    const ROWS = 58;
    let cellW = 8;
    let cellH = 12;
    let fontSize = 11;

    let startTime = performance.now();
    let demoTargetMs = null;
    let celebrated = false;
    let yearBurstActive = 0;
    let totalBursts = 0;
    let scrollProgress = 0; // 0..1 based on hero scroll

    let treeNodes = [];
    let yearNodes = [];
    let goatNodes = [];
    let rockets = [];
    let sparks = [];
    let snow = [];
    let currentYearShown = "";
    let nextAutoFirework = 0;
    let goatAnim = 0;

    function updateScrollProgress() {
      const hero = document.getElementById("hero") || widget.closest("section");
      if (!hero) {
        scrollProgress = 1;
        return;
      }
      const rect = hero.getBoundingClientRect();
      const viewH = window.innerHeight || 800;
      // Progress: when hero is fully in view or scrolling through it
      const start = viewH * 0.15;
      const end = viewH * 0.85;
      const visible = Math.max(0, Math.min(1, (viewH - rect.top) / (viewH + rect.height * 0.6)));
      scrollProgress = Math.max(0, Math.min(1, visible));
    }

    window.addEventListener("scroll", updateScrollProgress, { passive: true });
    window.addEventListener("resize", updateScrollProgress);
    updateScrollProgress();

    function resize() {
      const wrapW = Math.max(300, Math.min(widget.clientWidth || 360, 900));
      COLS = wrapW < 480 ? 64 : 80;
      cellW = wrapW / COLS;
      cellH = cellW * 1.42;
      fontSize = Math.max(8, Math.floor(cellH * 0.9));

      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const cssH = Math.round(ROWS * cellH);
      canvas.style.width = wrapW + "px";
      canvas.style.height = cssH + "px";
      canvas.width = Math.round(wrapW * dpr);
      canvas.height = Math.round(cssH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      buildTreeGeometry();
      buildYearGeometry(currentYearShown || getTargetState().yearText, false);
      initSnow();
    }

    function initSnow() {
      snow = [];
      for (let i = 0; i < 40; i++) {
        snow.push({
          x: Math.random() * COLS,
          y: Math.random() * ROWS,
          vy: 1.0 + Math.random() * 1.8,
          ch: Math.random() < 0.5 ? "." : "*",
        });
      }
    }

    function buildTreeGeometry() {
      treeNodes = [];
      const cx = Math.floor(COLS / 2);
      const starY = 5;

      const starOffsets = [
        [0, -1, "^"], [-1, 0, "<"], [0, 0, "*"], [1, 0, ">"], [0, 1, "v"],
        [-2, 0, "."], [2, 0, "."], [0, -2, "."],
      ];
      for (const [dx, dy, ch] of starOffsets) {
        treeNodes.push({
          tx: cx + dx, ty: starY + dy,
          sx: cx + (Math.random() - 0.5) * 20, sy: ROWS + 3 + Math.random() * 8,
          kind: "star", ch, phase: Math.random() * 6.28, delay: 0.15 + Math.random() * 0.1,
        });
      }

      const tiers = [
        { y0: 7, h: 5, w0: 1, w1: 6 },
        { y0: 11, h: 5, w0: 3, w1: 10 },
        { y0: 15, h: 5, w0: 5, w1: 14 },
        { y0: 19, h: 5, w0: 7, w1: 18 },
        { y0: 23, h: 6, w0: 9, w1: 22 },
        { y0: 28, h: 6, w0: 11, w1: 26 },
      ];
      const used = new Set();

      for (const t of tiers) {
        for (let r = 0; r < t.h; r++) {
          const y = t.y0 + r;
          const half = Math.round(t.w0 + (t.w1 - t.w0) * (r / Math.max(1, t.h - 1)));
          for (let dx = -half; dx <= half; dx++) {
            const x = cx + dx;
            const key = `${x},${y}`;
            if (used.has(key)) continue;
            used.add(key);

            const edge = Math.abs(dx) === half;
            let kind = "foliage";
            if (!edge && Math.random() < 0.1) kind = "ornament";
            else if (edge) kind = "edge";

            const progressY = (34 - y) / 28;
            treeNodes.push({
              tx: x, ty: y,
              sx: cx + (Math.random() - 0.5) * 28,
              sy: ROWS + 2 + Math.random() * 10,
              kind,
              ch: edge ? (dx < 0 ? "/" : "\\") : CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)],
              colorIdx: Math.floor(Math.random() * 3),
              phase: Math.random() * 6.28,
              delay: progressY * 0.85 + Math.random() * 0.08, // scroll-mapped
            });
          }
        }
      }

      for (let y = 34; y <= 36; y++) {
        for (let dx = -2; dx <= 2; dx++) {
          treeNodes.push({
            tx: cx + dx, ty: y,
            sx: cx + dx, sy: ROWS + 4,
            kind: "trunk",
            ch: Math.abs(dx) === 2 ? "|" : "#",
            phase: 0,
            delay: 0.05 + Math.random() * 0.05,
          });
        }
      }
    }

    function buildYearGeometry(yearStr, explodeOld) {
      if (explodeOld && yearNodes.length) {
        for (const n of yearNodes) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 5 + Math.random() * 12;
          sparks.push({
            x: n.tx, y: n.ty,
            vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 3,
            life: 0.8 + Math.random() * 0.5, maxLife: 1.3,
            color: Math.random() < 0.55 ? "#f5c451" : "#f97316",
            ch: CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)],
          });
        }
      }

      currentYearShown = yearStr;
      yearNodes = [];
      const charW = 5;
      const gap = 2;
      const totalW = yearStr.length * charW + (yearStr.length - 1) * gap;
      const startX = Math.floor((COLS - totalW) / 2);
      const startY = 40;

      for (let i = 0; i < yearStr.length; i++) {
        const glyph = FONT_5X7[yearStr[i]];
        if (!glyph) continue;
        const gx = startX + i * (charW + gap);
        for (let r = 0; r < glyph.length; r++) {
          for (let c = 0; c < glyph[r].length; c++) {
            if (glyph[r][c] === "1") {
              yearNodes.push({
                tx: gx + c,
                ty: startY + r,
                sx: gx + c + (Math.random() - 0.5) * 14,
                sy: explodeOld ? startY + r - 7 - Math.random() * 7 : ROWS + 3 + Math.random() * 6,
                phase: Math.random() * 6.28,
                delay: explodeOld ? Math.random() * 0.3 : 0.55 + i * 0.08,
              });
            }
          }
        }
      }

      goatNodes = [];
      if (yearStr === "2027") {
        const goatStartX = Math.floor(COLS / 2) - 5;
        const goatStartY = 39;
        GOAT_ART.forEach((line, ri) => {
          for (let ci = 0; ci < line.length; ci++) {
            if (line[ci] !== " ") {
              goatNodes.push({
                tx: goatStartX + ci,
                ty: goatStartY + ri,
                ch: line[ci],
                phase: Math.random() * 6.28,
              });
            }
          }
        });
      }
    }

    function launchRocket(targetX, targetY, paletteMode) {
      const rx = targetX ?? (6 + Math.random() * (COLS - 12));
      const ry = targetY ?? (2 + Math.random() * 12);
      rockets.push({
        x: rx + (Math.random() - 0.5) * 6,
        y: ROWS - 1,
        tx: rx,
        ty: ry,
        vy: -(28 + Math.random() * 10),
        palette: paletteMode || (Math.random() < 0.5 ? "gold" : "fire"),
      });
    }

    function burstAt(x, y, palette) {
      totalBursts += 1;
      const colors = palette === "gold"
        ? ["#fff1b8", "#f5c451", "#d4af37", "#f97316"]
        : ["#ef4444", "#f97316", "#f5c451", "#fff1b8"];
      const count = 30 + Math.floor(Math.random() * 14);
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
        const spd = 5 + Math.random() * 13;
        sparks.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.72,
          life: 0.8 + Math.random() * 0.75,
          maxLife: 1.55,
          color: colors[i % colors.length],
          ch: FIRE_CHARS[i % FIRE_CHARS.length],
        });
      }
    }

    function launchSalvo() {
      const spots = [
        [COLS * 0.2, 6, "fire"],
        [COLS * 0.5, 3, "gold"],
        [COLS * 0.8, 6, "fire"],
        [COLS * 0.35, 10, "gold"],
        [COLS * 0.65, 10, "fire"],
      ];
      spots.forEach(([x, y, p], idx) => {
        setTimeout(() => launchRocket(x, y, p), idx * 180);
      });
    }

    function getTargetState() {
      const now = Date.now();
      const target = demoTargetMs ?? TARGET_MSK_MS;
      const diff = target - now;
      if (diff <= 0) {
        return { is2027: true, yearText: "2027", subText: "🐐 НОВЫЙ ГОД", remSec: 0 };
      }
      const totalSec = Math.ceil(diff / 1000);
      const d = Math.floor(totalSec / 86400);
      const h = Math.floor((totalSec % 86400) / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;
      const pad = (v) => String(v).padStart(2, "0");
      return {
        is2027: false,
        yearText: "2026",
        subText: `${pad(d)}д ${pad(h)}:${pad(m)}:${pad(s)}`,
        remSec: totalSec,
      };
    }

    let lastTs = performance.now();
    function frame(ts) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      const elapsed = (ts - startTime) / 1000;
      const state = getTargetState();

      // Scroll-driven effective time for assembly (0..1 maps to build progress)
      const scrollDriven = scrollProgress * 4.2; // stretch so full scroll builds the tree
      const effectiveElapsed = Math.max(elapsed * 0.35, scrollDriven);

      if (state.yearText !== currentYearShown) {
        buildYearGeometry(state.yearText, true);
        yearBurstActive = ts;
      }
      if (state.is2027 && !celebrated) {
        celebrated = true;
        launchSalvo();
      }

      if (effectiveElapsed > 2.5 && ts > nextAutoFirework) {
        launchRocket();
        nextAutoFirework = ts + (state.is2027 ? 1100 : 2600) + Math.random() * 1400;
      }

      const wCss = canvas.clientWidth;
      const hCss = canvas.clientHeight;
      ctx.fillStyle = "#050b09";
      ctx.fillRect(0, 0, wCss, hCss);

      ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // Snow
      ctx.fillStyle = "rgba(255, 241, 184, 0.25)";
      for (const s of snow) {
        s.y += s.vy * dt;
        if (s.y > ROWS) { s.y = 0; s.x = Math.random() * COLS; }
        ctx.fillText(s.ch, s.x * cellW, s.y * cellH);
      }

      const cx = Math.floor(COLS / 2);
      for (const n of treeNodes) {
        const localT = Math.max(0, Math.min(1, (effectiveElapsed - n.delay) / 1.1));
        if (localT <= 0) continue;
        const ease = 1 - Math.pow(1 - localT, 3);
        const x = n.sx + (n.tx - n.sx) * ease;
        const y = n.sy + (n.ty - n.sy) * ease;

        if (n.kind === "star") {
          const pulse = 0.65 + 0.35 * Math.sin(elapsed * 5.2 + n.phase);
          ctx.fillStyle = `rgba(255, 241, 184, ${pulse})`;
          ctx.shadowColor = "#f5c451";
          ctx.shadowBlur = 12;
          ctx.fillText(n.ch, (x + 0.5) * cellW, (y + 0.5) * cellH);
          ctx.shadowBlur = 0;
        } else if (n.kind === "trunk") {
          ctx.fillStyle = "#a16207";
          ctx.fillText(n.ch, (x + 0.5) * cellW, (y + 0.5) * cellH);
        } else if (n.kind === "ornament") {
          const blink = 0.6 + 0.4 * Math.sin(elapsed * 4.2 + n.phase);
          const cols = ["#ef4444", "#f5c451", "#f97316"];
          ctx.fillStyle = cols[n.colorIdx];
          ctx.globalAlpha = blink;
          ctx.shadowColor = cols[n.colorIdx];
          ctx.shadowBlur = 7;
          ctx.fillText("O", (x + 0.5) * cellW, (y + 0.5) * cellH);
          ctx.shadowBlur = 0;
          ctx.globalAlpha = 1;
        } else {
          const normY = (n.ty - 7) / 28;
          const spiralPhase = normY * 14 - elapsed * 2.4;
          const spiralX = cx + Math.sin(spiralPhase) * (3 + normY * 18);
          const isGarland = Math.cos(spiralPhase) > 0 && Math.abs(n.tx - spiralX) < 1.4;

          if (isGarland && localT >= 0.9) {
            ctx.fillStyle = "#f5c451";
            ctx.shadowColor = "#f5c451";
            ctx.shadowBlur = 6;
            ctx.fillText("*", (x + 0.5) * cellW, (y + 0.5) * cellH);
            ctx.shadowBlur = 0;
          } else {
            const greens = ["#0f766e", "#15803d", "#22c55e"];
            ctx.fillStyle = n.kind === "edge" ? "#34d399" : greens[(n.colorIdx + Math.floor(elapsed + n.phase)) % 3];
            const sym = n.kind === "edge" ? n.ch : CODE_CHARS[Math.floor(elapsed * 2.8 + n.phase * 8) % CODE_CHARS.length];
            ctx.fillText(sym, (x + 0.5) * cellW, (y + 0.5) * cellH);
          }
        }
      }

      // Year
      const yearColor = state.is2027 ? "#f97316" : "#fff1b8";
      const yearGlow = state.is2027 ? "#ef4444" : "#d4af37";
      ctx.shadowColor = yearGlow;
      ctx.shadowBlur = state.is2027 ? 14 : 7;
      for (const n of yearNodes) {
        const localT = Math.max(0, Math.min(1, (effectiveElapsed - n.delay) / 0.9));
        if (localT <= 0) continue;
        const ease = 1 - Math.pow(1 - localT, 3);
        const x = n.sx + (n.tx - n.sx) * ease;
        const y = n.sy + (n.ty - n.sy) * ease;
        ctx.fillStyle = yearColor;
        ctx.fillText("#", (x + 0.5) * cellW, (y + 0.5) * cellH);
      }
      ctx.shadowBlur = 0;

      // Animated goat
      if (state.is2027 && goatNodes.length) {
        goatAnim += dt * 2.0;
        const bob = Math.sin(goatAnim) * 0.5;
        ctx.fillStyle = "#f97316";
        ctx.shadowColor = "#ef4444";
        ctx.shadowBlur = 9;
        for (const g of goatNodes) {
          ctx.fillText(g.ch, (g.tx + 0.5) * cellW, (g.ty + 0.5 + bob) * cellH);
        }
        ctx.shadowBlur = 0;
      }

      // Sparks / rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.y += r.vy * dt;
        if (r.y <= r.ty) {
          burstAt(r.tx, r.ty, r.palette);
          rockets.splice(i, 1);
        } else {
          ctx.fillStyle = "#f5c451";
          ctx.fillText("|", r.x * cellW, r.y * cellH);
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 7 * dt;
        s.life -= dt;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
        ctx.fillStyle = s.color;
        ctx.fillText(s.ch, s.x * cellW, s.y * cellH);
        ctx.globalAlpha = 1;
      }

      if (countdownEl) {
        countdownEl.textContent = state.subText;
      }

      requestAnimationFrame(frame);
    }

    btnRebuild?.addEventListener("click", () => {
      startTime = performance.now();
      buildTreeGeometry();
      buildYearGeometry(getTargetState().yearText, false);
    });
    btnFirework?.addEventListener("click", launchSalvo);
    btnDemo?.addEventListener("click", () => {
      demoTargetMs = Date.now() + 5000;
      celebrated = false;
    });

    window.addEventListener("resize", resize);
    resize();
    requestAnimationFrame(frame);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountWidget);
  } else {
    mountWidget();
  }
})();
