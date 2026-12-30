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

  // Simple goat ASCII for 2027 celebration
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
        max-width: 720px;
        margin: 0 auto 12px auto;
        background: transparent;
        border: none;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      }
      #ascii-tree-canvas {
        display: block;
        width: 100%;
        height: auto;
        cursor: pointer;
      }
      .ascii-hud {
        padding: 8px 0 4px 0;
        text-align: center;
        background: transparent;
      }
      .ascii-countdown {
        font-size: 13px;
        color: #f5c451;
        letter-spacing: 0.5px;
        margin-bottom: 8px;
        text-shadow: 0 0 8px rgba(245, 196, 81, 0.6);
      }
      .ascii-controls {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        justify-content: center;
      }
      .ascii-btn {
        appearance: none;
        border: 1px solid rgba(212, 175, 55, 0.5);
        background: rgba(13, 74, 48, 0.55);
        color: #fef3c7;
        font-family: inherit;
        font-size: 11px;
        padding: 6px 10px;
        border-radius: 9px;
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
      if (area > bestArea && rect.width >= 80 && rect.height >= 80) {
        bestArea = area;
        targetSvg = svg;
      }
    }

    if (targetSvg && targetSvg.parentNode) {
      targetSvg.style.display = "none";
      targetSvg.parentNode.insertBefore(widget, targetSvg);
    } else {
      const anchor = document.querySelector("header, section, main") || document.body;
      anchor.insertBefore(widget, anchor.firstChild);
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

    let COLS = 60;
    const ROWS = 42;
    let cellW = 8;
    let cellH = 13;
    let fontSize = 12;

    let startTime = performance.now();
    let demoTargetMs = null;
    let celebrated = false;
    let yearBurstActive = 0;
    let totalBursts = 0;

    let treeNodes = [];
    let yearNodes = [];
    let goatNodes = [];
    let rockets = [];
    let sparks = [];
    let snow = [];
    let currentYearShown = "";
    let nextAutoFirework = 0;
    let goatAnim = 0;

    function resize() {
      const wrapW = Math.max(280, Math.min(widget.clientWidth || 340, 680));
      COLS = wrapW < 420 ? 58 : 70;
      cellW = wrapW / COLS;
      cellH = cellW * 1.55;
      fontSize = Math.max(9, Math.floor(cellH * 0.95));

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
      for (let i = 0; i < 32; i++) {
        snow.push({
          x: Math.random() * COLS,
          y: Math.random() * ROWS,
          vy: 1.2 + Math.random() * 2.0,
          ch: Math.random() < 0.45 ? "." : "*",
        });
      }
    }

    function buildTreeGeometry() {
      treeNodes = [];
      const cx = Math.floor(COLS / 2);
      const starY = 4;

      const starOffsets = [
        [0, -1, "^"], [-1, 0, "<"], [0, 0, "*"], [1, 0, ">"], [0, 1, "v"],
        [-2, 0, "."], [2, 0, "."], [0, -2, "."],
      ];
      for (const [dx, dy, ch] of starOffsets) {
        treeNodes.push({
          tx: cx + dx, ty: starY + dy,
          sx: cx + (Math.random() - 0.5) * 16, sy: ROWS + 2 + Math.random() * 6,
          kind: "star", ch, phase: Math.random() * 6.28, delay: 1.4 + Math.random() * 0.3,
        });
      }

      const tiers = [
        { y0: 6, h: 4, w0: 1, w1: 5 },
        { y0: 9, h: 4, w0: 3, w1: 9 },
        { y0: 12, h: 4, w0: 5, w1: 12 },
        { y0: 15, h: 4, w0: 7, w1: 15 },
        { y0: 18, h: 5, w0: 9, w1: 18 },
        { y0: 22, h: 5, w0: 11, w1: 21 },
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
            if (!edge && Math.random() < 0.09) kind = "ornament";
            else if (edge) kind = "edge";

            const progressY = (26 - y) / 20;
            treeNodes.push({
              tx: x, ty: y,
              sx: cx + (Math.random() - 0.5) * 22,
              sy: ROWS + 1 + Math.random() * 8,
              kind,
              ch: edge ? (dx < 0 ? "/" : "\\") : CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)],
              colorIdx: Math.floor(Math.random() * 3),
              phase: Math.random() * 6.28,
              delay: progressY * 1.3 + Math.random() * 0.2,
            });
          }
        }
      }

      for (let y = 27; y <= 29; y++) {
        for (let dx = -2; dx <= 2; dx++) {
          treeNodes.push({
            tx: cx + dx, ty: y,
            sx: cx + dx, sy: ROWS + 3,
            kind: "trunk",
            ch: Math.abs(dx) === 2 ? "|" : "#",
            phase: 0,
            delay: Math.random() * 0.2,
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
      const startY = 32;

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
                sx: gx + c + (Math.random() - 0.5) * 12,
                sy: explodeOld ? startY + r - 6 - Math.random() * 6 : ROWS + 2 + Math.random() * 5,
                phase: Math.random() * 6.28,
                delay: explodeOld ? Math.random() * 0.3 : 0.5 + i * 0.1 + Math.random() * 0.15,
              });
            }
          }
        }
      }

      // Build goat when 2027
      goatNodes = [];
      if (yearStr === "2027") {
        const goatStartX = Math.floor(COLS / 2) - 4;
        const goatStartY = 31;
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
      const ry = targetY ?? (2 + Math.random() * 10);
      rockets.push({
        x: rx + (Math.random() - 0.5) * 5,
        y: ROWS - 1,
        tx: rx,
        ty: ry,
        vy: -(26 + Math.random() * 9),
        palette: paletteMode || (Math.random() < 0.5 ? "gold" : "fire"),
      });
    }

    function burstAt(x, y, palette) {
      totalBursts += 1;
      const colors = palette === "gold"
        ? ["#fff1b8", "#f5c451", "#d4af37", "#f97316"]
        : ["#ef4444", "#f97316", "#f5c451", "#fff1b8"];
      const count = 26 + Math.floor(Math.random() * 12);
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.18;
        const spd = 4.5 + Math.random() * 11;
        sparks.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.7,
          life: 0.75 + Math.random() * 0.7,
          maxLife: 1.45,
          color: colors[i % colors.length],
          ch: FIRE_CHARS[i % FIRE_CHARS.length],
        });
      }
    }

    function launchSalvo() {
      const spots = [
        [COLS * 0.22, 4, "fire"],
        [COLS * 0.5, 2, "gold"],
        [COLS * 0.78, 4, "fire"],
        [COLS * 0.38, 8, "gold"],
        [COLS * 0.62, 8, "fire"],
      ];
      spots.forEach(([x, y, p], idx) => {
        setTimeout(() => launchRocket(x, y, p), idx * 160);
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

      if (state.yearText !== currentYearShown) {
        buildYearGeometry(state.yearText, true);
        yearBurstActive = ts;
      }
      if (state.is2027 && !celebrated) {
        celebrated = true;
        launchSalvo();
      }

      if (elapsed > 2.0 && ts > nextAutoFirework) {
        launchRocket();
        nextAutoFirework = ts + (state.is2027 ? 1000 : 2400) + Math.random() * 1200;
      }

      const wCss = canvas.clientWidth;
      const hCss = canvas.clientHeight;
      ctx.fillStyle = "#050b09";
      ctx.fillRect(0, 0, wCss, hCss);

      ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // Snow
      ctx.fillStyle = "rgba(255, 241, 184, 0.22)";
      for (const s of snow) {
        s.y += s.vy * dt;
        if (s.y > ROWS) { s.y = 0; s.x = Math.random() * COLS; }
        ctx.fillText(s.ch, s.x * cellW, s.y * cellH);
      }

      const cx = Math.floor(COLS / 2);
      for (const n of treeNodes) {
        const localT = Math.max(0, Math.min(1, (elapsed - n.delay) / 0.7));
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
          const normY = (n.ty - 6) / 20;
          const spiralPhase = normY * 13 - elapsed * 2.6;
          const spiralX = cx + Math.sin(spiralPhase) * (2.5 + normY * 15);
          const isGarland = Math.cos(spiralPhase) > 0 && Math.abs(n.tx - spiralX) < 1.3;

          if (isGarland && localT >= 0.92) {
            ctx.fillStyle = "#f5c451";
            ctx.shadowColor = "#f5c451";
            ctx.shadowBlur = 6;
            ctx.fillText("*", (x + 0.5) * cellW, (y + 0.5) * cellH);
            ctx.shadowBlur = 0;
          } else {
            const greens = ["#0f766e", "#15803d", "#22c55e"];
            ctx.fillStyle = n.kind === "edge" ? "#34d399" : greens[(n.colorIdx + Math.floor(elapsed + n.phase)) % 3];
            const sym = n.kind === "edge" ? n.ch : CODE_CHARS[Math.floor(elapsed * 3.2 + n.phase * 9) % CODE_CHARS.length];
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
        const localT = Math.max(0, Math.min(1, (elapsed - n.delay) / 0.65));
        if (localT <= 0) continue;
        const ease = 1 - Math.pow(1 - localT, 3);
        const x = n.sx + (n.tx - n.sx) * ease;
        const y = n.sy + (n.ty - n.sy) * ease;
        ctx.fillStyle = yearColor;
        ctx.fillText("#", (x + 0.5) * cellW, (y + 0.5) * cellH);
      }
      ctx.shadowBlur = 0;

      // Animated goat on 2027
      if (state.is2027 && goatNodes.length) {
        goatAnim += dt * 2.2;
        const bob = Math.sin(goatAnim) * 0.4;
        ctx.fillStyle = "#f97316";
        ctx.shadowColor = "#ef4444";
        ctx.shadowBlur = 8;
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
        s.vy += 8 * dt;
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

      // Update countdown text
      if (countdownEl) {
        countdownEl.textContent = state.is2027 ? state.subText : state.subText;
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
