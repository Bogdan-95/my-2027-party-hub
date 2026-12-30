(() => {
  const TARGET_MSK_MS = Date.parse("2027-01-01T00:00:00+03:00");

  const FONT_5X7 = {
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  };

  const FONT_3X5 = {
    "0": ["111", "101", "101", "101", "111"],
    "1": ["010", "110", "010", "010", "111"],
    "2": ["111", "001", "111", "100", "111"],
    "3": ["111", "001", "111", "001", "111"],
    "4": ["101", "101", "111", "001", "001"],
    "5": ["111", "100", "111", "001", "111"],
    "6": ["111", "100", "111", "101", "111"],
    "7": ["111", "001", "010", "010", "010"],
    "8": ["111", "101", "111", "101", "111"],
    "9": ["111", "101", "111", "001", "111"],
    ":": ["0", "1", "0", "1", "0"],
    " ": ["000", "000", "000", "000", "000"],
    "H": ["101", "101", "111", "101", "101"],
    "A": ["111", "101", "111", "101", "101"],
    "P": ["111", "101", "111", "100", "100"],
    "Y": ["101", "101", "111", "010", "010"],
    "N": ["101", "111", "111", "101", "101"],
    "E": ["111", "100", "111", "100", "111"],
    "W": ["101", "101", "111", "111", "101"],
    "R": ["111", "101", "111", "110", "101"],
  };

  const CODE_CHARS = "01*+#:.^~/\\=";
  const FIRE_CHARS = "*+#.:o01";

  const GOAT_ART = [
    "  \\^/  ",
    " (\\__/)",
    " (='.'=)",
    " (\")_(\")",
  ];

  function injectStyles() {
    if (document.getElementById("ascii-tree-styles")) return;
    const style = document.createElement("style");
    style.id = "ascii-tree-styles";
    style.textContent = `
      #ascii-tree-widget {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        width: 100%;
        max-width: 720px;
        margin: 0 auto;
        padding: 10px 8px 12px;
        background: linear-gradient(180deg, #040907 0%, #07140f 100%);
        border: 1px solid rgba(212, 175, 55, 0.35);
        border-radius: 22px;
        box-shadow: 0 18px 48px rgba(0, 0, 0, 0.65), inset 0 0 28px rgba(16, 120, 78, 0.14);
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      }
      @media (max-width: 640px) {
        #ascii-tree-widget { max-width: 100%; padding: 8px 6px 10px; }
      }
      #ascii-tree-canvas {
        display: block;
        margin: 0 auto;
        background: transparent;
        border-radius: 14px;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
      }
      .ascii-hud {
        padding: 6px 0 2px 0;
        text-align: center;
        width: 100%;
      }
      .ascii-controls {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        justify-content: center;
      }
      .ascii-btn {
        appearance: none;
        border: 1px solid rgba(212, 175, 55, 0.55);
        background: rgba(10, 40, 28, 0.75);
        color: #fef3c7;
        font-family: inherit;
        font-size: 13px;
        padding: 8px 14px;
        border-radius: 12px;
        cursor: pointer;
        transition: transform 0.12s ease, box-shadow 0.12s ease;
      }
      .ascii-btn:active { transform: scale(0.94); }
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
        <div class="ascii-controls">
          <button type="button" class="ascii-btn" id="ascii-btn-rebuild">🔄 Пересобрать</button>
          <button type="button" class="ascii-btn" id="ascii-btn-firework">🎆 Салют</button>
        </div>
      </div>
    `;

    const mount = document.getElementById("treeMount");
    if (mount) {
      mount.appendChild(widget);
    } else {
      const anchor = document.querySelector("#hero") || document.body;
      anchor.insertBefore(widget, anchor.firstChild);
    }

    startEngine(widget);
  }

  function startEngine(widget) {
    const canvas = widget.querySelector("#ascii-tree-canvas");
    const ctx = canvas.getContext("2d");
    const btnRebuild = widget.querySelector("#ascii-btn-rebuild");
    const btnFirework = widget.querySelector("#ascii-btn-firework");

    let COLS = 54;
    const ROWS = 54;
    let cellW = 8;
    let cellH = 12;
    let fontSize = 10;
    let isMobile = true;
    let lastCols = -1;

    let startTime = performance.now();
    let yearStartTime = performance.now();
    let celebrated = false;

    let treeNodes = [];
    let yearNodes = [];
    let timerNodes = [];
    let goatNodes = [];
    let rockets = [];
    let sparks = [];
    let snow = [];
    let currentYearShown = "";
    let goatAnim = 0;

    const ASSEMBLY_DURATION = 4.5;

    let logicalW = 360;
    let logicalH = 480;

    function resize() {
      const wrapW = Math.max(280, Math.min(widget.clientWidth || 360, 720));
      isMobile = window.innerWidth < 640;
      COLS = isMobile ? 54 : 68;
      const availW = wrapW - 16;
      const maxH = isMobile
        ? Math.max(340, window.innerHeight - 175)
        : Math.floor(window.innerHeight * 0.72);

      cellW = Math.min(availW / COLS, maxH / (ROWS * 1.32));
      cellH = cellW * 1.32;
      fontSize = Math.max(6, Math.floor(Math.min(cellW * 1.38, cellH * 0.90)));

      logicalW = Math.round(COLS * cellW);
      logicalH = Math.round(ROWS * cellH);

      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      canvas.style.width = logicalW + "px";
      canvas.style.height = logicalH + "px";
      canvas.width = Math.round(logicalW * dpr);
      canvas.height = Math.round(logicalH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const colsChanged = typeof lastCols === "undefined" || lastCols !== COLS;
      lastCols = COLS;
      if (colsChanged) {
        buildTreeGeometry();
        initSnow();
      }
      buildYearGeometry(currentYearShown || getTargetState().yearText, false);
    }

    function initSnow() {
      snow = [];
      for (let i = 0; i < 40; i++) {
        snow.push({
          x: Math.random() * COLS,
          y: Math.random() * ROWS,
          vy: 0.5 + Math.random() * 1.1,
          ch: Math.random() < 0.6 ? "." : "*",
        });
      }
    }

    function buildTreeGeometry() {
      treeNodes = [];
      const cx = Math.floor(COLS / 2);
      const starY = 2;

      const starOffsets = [
        [0, -1, "^"], [-1, 0, "<"], [0, 0, "*"], [1, 0, ">"], [0, 1, "v"],
        [-2, 0, "."], [2, 0, "."],
      ];
      for (const [dx, dy, ch] of starOffsets) {
        treeNodes.push({
          tx: cx + dx, ty: starY + dy,
          sx: cx + (Math.random() - 0.5) * 12, sy: ROWS + Math.random() * 2,
          kind: "star", ch, phase: Math.random() * 6.28,
          delay: ASSEMBLY_DURATION * 0.88 + Math.random() * 0.25,
        });
      }

      const maxHalf = isMobile ? 21 : 25;
      const tiers = isMobile
        ? [
            { y0: 3, h: 4, w0: 1, w1: 5 },
            { y0: 7, h: 4, w0: 3, w1: 8 },
            { y0: 11, h: 4, w0: 5, w1: 11 },
            { y0: 15, h: 4, w0: 7, w1: 14 },
            { y0: 19, h: 5, w0: 9, w1: 18 },
            { y0: 24, h: 5, w0: 11, w1: 21 },
          ]
        : [
            { y0: 3, h: 4, w0: 1, w1: 6 },
            { y0: 7, h: 4, w0: 3, w1: 10 },
            { y0: 11, h: 4, w0: 5, w1: 14 },
            { y0: 15, h: 4, w0: 7, w1: 18 },
            { y0: 19, h: 5, w0: 9, w1: 22 },
            { y0: 24, h: 5, w0: 12, w1: 25 },
          ];

      const used = new Set();
      for (const t of tiers) {
        for (let r = 0; r < t.h; r++) {
          const y = t.y0 + r;
          const half = Math.min(maxHalf, Math.round(t.w0 + (t.w1 - t.w0) * (r / Math.max(1, t.h - 1))));
          for (let dx = -half; dx <= half; dx++) {
            const x = cx + dx;
            const key = `${x},${y}`;
            if (used.has(key)) continue;
            used.add(key);

            const edge = Math.abs(dx) === half;
            let kind = "foliage";
            if (!edge && Math.random() < 0.11) kind = "ornament";
            else if (edge) kind = "edge";

            const progressFromBottom = 1 - ((y - 3) / 28);
            treeNodes.push({
              tx: x, ty: y,
              sx: cx + (Math.random() - 0.5) * 16,
              sy: ROWS + Math.random() * 4,
              kind,
              ch: edge ? (dx < 0 ? "/" : "\\") : CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)],
              colorIdx: Math.floor(Math.random() * 3),
              phase: Math.random() * 6.28,
              delay: progressFromBottom * (ASSEMBLY_DURATION * 0.82) + Math.random() * 0.1,
            });
          }
        }
      }

      for (let y = 29; y <= 31; y++) {
        for (let dx = -2; dx <= 2; dx++) {
          treeNodes.push({
            tx: cx + dx, ty: y,
            sx: cx + dx, sy: ROWS + 1,
            kind: "trunk",
            ch: Math.abs(dx) === 2 ? "|" : "#",
            phase: 0,
            delay: 0.01 + Math.random() * 0.02,
          });
        }
      }
    }

    function buildYearGeometry(yearStr, explodeOld) {
      if (explodeOld && yearNodes.length) {
        for (const n of yearNodes) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 3 + Math.random() * 8;
          sparks.push({
            x: n.tx, y: n.ty,
            vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 1.5,
            life: 0.6 + Math.random() * 0.35, maxLife: 1.1,
            color: Math.random() < 0.5 ? "#f5c451" : "#f97316",
            ch: CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)],
          });
        }
        yearStartTime = performance.now();
      }

      currentYearShown = yearStr;
      yearNodes = [];
      const charW = 5;
      const gap = 2;
      const totalW = yearStr.length * charW + (yearStr.length - 1) * gap;
      const startX = Math.floor((COLS - totalW) / 2);
      const startY = 34;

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
                sx: gx + c + (Math.random() - 0.5) * 6,
                sy: explodeOld ? startY + r - 3 : ROWS + Math.random() * 2,
                phase: Math.random() * 6.28,
                delay: explodeOld ? Math.random() * 0.12 : 0.25 + i * 0.04,
              });
            }
          }
        }
      }

      goatNodes = [];
      if (yearStr === "2027") {
        const goatStartX = isMobile
          ? Math.max(2, Math.floor(COLS / 2) + 8)
          : Math.floor(COLS / 2) + 14;
        const goatStartY = 32;
        GOAT_ART.forEach((line, ri) => {
          for (let ci = 0; ci < line.length; ci++) {
            if (line[ci] !== " ") {
              const tx = Math.min(COLS - 2, goatStartX + ci);
              goatNodes.push({
                tx,
                ty: goatStartY + ri,
                ch: line[ci],
                phase: Math.random() * 6.28,
              });
            }
          }
        });
      }
    }

    let lastTimerText = "";
    function buildTimerGeometry(text) {
      if (text === lastTimerText) return;
      lastTimerText = text;
      timerNodes = [];

      const lines = (isMobile && text === "HAPPY NEW YEAR")
        ? ["HAPPY", "NEW YEAR"]
        : [text];
      const baseY = isMobile ? 42 : 43;

      lines.forEach((line, li) => {
        let totalW = 0;
        const glyphs = [];
        for (const ch of line) {
          const g = FONT_3X5[ch] || FONT_3X5[" "];
          glyphs.push(g);
          totalW += (g[0] || "").length + 1;
        }
        totalW = Math.max(0, totalW - 1);
        let x = Math.floor((COLS - totalW) / 2);
        const y = baseY + li * 6;

        for (const g of glyphs) {
          const w = (g[0] || "").length;
          for (let r = 0; r < g.length; r++) {
            for (let c = 0; c < g[r].length; c++) {
              if (g[r][c] === "1") {
                timerNodes.push({
                  tx: x + c,
                  ty: y + r,
                  phase: Math.random() * 6.28,
                });
              }
            }
          }
          x += w + 1;
        }
      });
    }

    function launchRocket(targetX, targetY) {
      rockets.push({
        x: targetX + (Math.random() - 0.5) * 3,
        y: ROWS - 1,
        tx: targetX,
        ty: targetY,
        vy: -(28 + Math.random() * 6),
        palette: Math.random() < 0.5 ? "gold" : "fire",
      });
    }

    function burstAt(x, y, palette) {
      const colors = palette === "gold"
        ? ["#fff1b8", "#f5c451", "#e6b800", "#f97316", "#22c55e"]
        : ["#ef4444", "#f97316", "#f5c451", "#a855f7", "#3b82f6"];
      const count = 42 + Math.floor(Math.random() * 24);
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
        const spd = 4 + Math.random() * 12;
        sparks.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.65,
          life: 0.8 + Math.random() * 0.6,
          maxLife: 1.5,
          color: colors[i % colors.length],
          ch: FIRE_CHARS[i % FIRE_CHARS.length],
        });
      }
    }

    function launchBigSalute() {
      const spots = [
        [COLS * 0.28, 4],
        [COLS * 0.5, 2],
        [COLS * 0.72, 4],
      ];
      spots.forEach(([x, y], idx) => {
        setTimeout(() => launchRocket(x, y), idx * 160);
      });
    }

    function getTargetState() {
      const now = Date.now();
      const diff = TARGET_MSK_MS - now;
      if (diff <= 0) {
        return { is2027: true, yearText: "2027", timerText: "HAPPY NEW YEAR", remSec: 0 };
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
        timerText: `${pad(d)}:${pad(h)}:${pad(m)}:${pad(s)}`,
        remSec: totalSec,
      };
    }

    let lastTs = performance.now();
    function frame(ts) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      const elapsed = (ts - startTime) / 1000;
      const yearElapsed = (ts - yearStartTime) / 1000;
      const state = getTargetState();

      if (state.yearText !== currentYearShown) {
        buildYearGeometry(state.yearText, true);
      }
      if (state.is2027 && !celebrated) {
        celebrated = true;
        launchBigSalute();
      }

      buildTimerGeometry(state.timerText);

      ctx.clearRect(0, 0, logicalW, logicalH);

      ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      ctx.fillStyle = "rgba(255, 241, 184, 0.18)";
      for (const s of snow) {
        s.y += s.vy * dt;
        if (s.y > ROWS) { s.y = 0; s.x = Math.random() * COLS; }
        ctx.fillText(s.ch, s.x * cellW, s.y * cellH);
      }

      const cx = Math.floor(COLS / 2);
      for (const n of treeNodes) {
        const localT = Math.max(0, Math.min(1, (elapsed - n.delay) / 1.2));
        if (localT <= 0) continue;
        const ease = 1 - Math.pow(1 - localT, 3);
        const x = n.sx + (n.tx - n.sx) * ease;
        const y = n.sy + (n.ty - n.sy) * ease;

        if (n.kind === "star") {
          const pulse = 0.65 + 0.35 * Math.sin(elapsed * 3 + n.phase);
          ctx.fillStyle = `rgba(255, 241, 184, ${pulse})`;
          ctx.shadowColor = "#f5c451";
          ctx.shadowBlur = 8;
          ctx.fillText(n.ch, (x + 0.5) * cellW, (y + 0.5) * cellH);
          ctx.shadowBlur = 0;
        } else if (n.kind === "trunk") {
          ctx.fillStyle = "#b45309";
          ctx.fillText(n.ch, (x + 0.5) * cellW, (y + 0.5) * cellH);
        } else if (n.kind === "ornament") {
          const blink = 0.6 + 0.4 * Math.sin(elapsed * 2.4 + n.phase);
          const cols = ["#ef4444", "#f5c451", "#f97316"];
          ctx.fillStyle = cols[n.colorIdx];
          ctx.globalAlpha = blink;
          ctx.shadowColor = cols[n.colorIdx];
          ctx.shadowBlur = 4;
          ctx.fillText("O", (x + 0.5) * cellW, (y + 0.5) * cellH);
          ctx.shadowBlur = 0;
          ctx.globalAlpha = 1;
        } else {
          const normY = (n.ty - 3) / 28;
          const spiralPhase = normY * 10 - elapsed * 1.1;
          const spiralX = cx + Math.sin(spiralPhase) * (1.5 + normY * 12);
          const isGarland = Math.cos(spiralPhase) > 0 && Math.abs(n.tx - spiralX) < 1.1;

          if (isGarland && localT >= 0.9) {
            ctx.fillStyle = "#f5c451";
            ctx.shadowColor = "#f5c451";
            ctx.shadowBlur = 3;
            ctx.fillText("*", (x + 0.5) * cellW, (y + 0.5) * cellH);
            ctx.shadowBlur = 0;
          } else {
            const greens = ["#0f766e", "#15803d", "#16a34a"];
            ctx.fillStyle = n.kind === "edge" ? "#34d399" : greens[(n.colorIdx + Math.floor(elapsed * 0.35 + n.phase)) % 3];
            const sym = n.kind === "edge" ? n.ch : CODE_CHARS[Math.floor(elapsed * 1.2 + n.phase * 3) % CODE_CHARS.length];
            ctx.fillText(sym, (x + 0.5) * cellW, (y + 0.5) * cellH);
          }
        }
      }

      const yearColor = state.is2027 ? "#f97316" : "#f5c451";
      const yearGlow = state.is2027 ? "#ef4444" : "#e6b800";
      ctx.shadowColor = yearGlow;
      ctx.shadowBlur = state.is2027 ? 10 : 5;
      for (const n of yearNodes) {
        const localT = Math.max(0, Math.min(1, (yearElapsed - n.delay) / 0.7));
        if (localT <= 0) continue;
        const ease = 1 - Math.pow(1 - localT, 3);
        const x = n.sx + (n.tx - n.sx) * ease;
        const y = n.sy + (n.ty - n.sy) * ease;
        ctx.fillStyle = yearColor;
        const sym = CODE_CHARS[Math.floor(yearElapsed * 1.6 + n.phase * 4) % CODE_CHARS.length];
        ctx.fillText(sym, (x + 0.5) * cellW, (y + 0.5) * cellH);
      }
      ctx.shadowBlur = 0;

      if (state.is2027 && goatNodes.length) {
        goatAnim += dt * 1.2;
        const bob = Math.sin(goatAnim) * 0.3;
        ctx.fillStyle = "#f97316";
        ctx.shadowColor = "#ef4444";
        ctx.shadowBlur = 5;
        for (const g of goatNodes) {
          ctx.fillText(g.ch, (g.tx + 0.5) * cellW, (g.ty + 0.5 + bob) * cellH);
        }
        ctx.shadowBlur = 0;
      }

      ctx.shadowColor = "#f5c451";
      ctx.shadowBlur = 3;
      for (const n of timerNodes) {
        const sym = CODE_CHARS[Math.floor(elapsed * 1.8 + n.phase * 5) % CODE_CHARS.length];
        ctx.fillStyle = "#fff1b8";
        ctx.fillText(sym, (n.tx + 0.5) * cellW, (n.ty + 0.5) * cellH);
      }
      ctx.shadowBlur = 0;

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
        s.vy += 5 * dt;
        s.life -= dt;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
        ctx.fillStyle = s.color;
        ctx.fillText(s.ch, s.x * cellW, s.y * cellH);
        ctx.globalAlpha = 1;
      }

      requestAnimationFrame(frame);
    }

    btnRebuild?.addEventListener("click", () => {
      startTime = performance.now();
      yearStartTime = performance.now();
      buildTreeGeometry();
      buildYearGeometry(getTargetState().yearText, false);
    });
    btnFirework?.addEventListener("click", launchBigSalute);

    canvas.addEventListener("click", (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * COLS;
      const y = ((e.clientY - rect.top) / rect.height) * ROWS;
      launchRocket(x, Math.max(2, y - 8));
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
