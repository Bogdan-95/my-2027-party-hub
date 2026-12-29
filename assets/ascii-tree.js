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
    " ": ["00", "00", "00", "00", "00"],
    "H": ["101", "101", "111", "101", "101"],
    "A": ["010", "101", "111", "101", "101"],
    "P": ["111", "101", "111", "100", "100"],
    "Y": ["101", "101", "010", "010", "010"],
    "N": ["111", "101", "101", "101", "101"],
    "E": ["111", "100", "110", "100", "111"],
    "W": ["101", "101", "111", "111", "101"],
    "R": ["110", "101", "110", "101", "101"],
  };

  const CODE_CHARS = "01*+#:.^~/\\=";
  const FIRE_CHARS = "*+#.:o01";

  function injectStyles() {
    if (document.getElementById("ascii-tree-styles")) return;
    const style = document.createElement("style");
    style.id = "ascii-tree-styles";
    style.textContent = `
      #ascii-tree-widget {
        width: 100%;
        max-width: 720px;
        margin: 0 auto 16px auto;
        background: linear-gradient(180deg, #050b09 0%, #091812 100%);
        border: 1px solid rgba(212, 175, 55, 0.38);
        border-radius: 18px;
        overflow: hidden;
        box-shadow: 0 14px 40px rgba(0, 0, 0, 0.55), inset 0 0 24px rgba(16, 120, 78, 0.14);
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      }
      #ascii-tree-canvas {
        display: block;
        width: 100%;
        height: auto;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
      }
      .ascii-hud {
        padding: 10px 12px 12px 12px;
        border-top: 1px solid rgba(212, 175, 55, 0.22);
        background: rgba(4, 10, 8, 0.92);
        text-align: left;
      }
      .ascii-telemetry {
        font-size: 11px;
        color: #9ca3af;
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 8px;
      }
      .ascii-telemetry b { color: #f5c451; font-weight: 600; }
      .ascii-codebox {
        font-size: 10.5px;
        line-height: 1.4;
        color: #6b7280;
        background: rgba(0, 0, 0, 0.35);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 8px;
        padding: 6px 8px;
        margin-bottom: 10px;
        overflow-x: auto;
        white-space: pre;
      }
      .ascii-codebox .hl { color: #f5c451; background: rgba(245, 196, 81, 0.08); }
      .ascii-controls {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        justify-content: center;
      }
      .ascii-btn {
        appearance: none;
        border: 1px solid rgba(212, 175, 55, 0.45);
        background: rgba(13, 74, 48, 0.45);
        color: #fef3c7;
        font-family: inherit;
        font-size: 12px;
        padding: 7px 12px;
        border-radius: 10px;
        cursor: pointer;
        transition: transform 0.12s ease, background 0.15s ease;
      }
      .ascii-btn:active { transform: scale(0.96); }
      .ascii-btn.active {
        background: rgba(220, 38, 38, 0.55);
        border-color: #f97316;
        color: #fff;
      }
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
        <div class="ascii-telemetry" id="ascii-telemetry"></div>
        <div class="ascii-codebox" id="ascii-codebox"></div>
        <div class="ascii-controls">
          <button type="button" class="ascii-btn" id="ascii-btn-rebuild">🔄 Пересобрать</button>
          <button type="button" class="ascii-btn" id="ascii-btn-firework">🎆 Салют</button>
          <button type="button" class="ascii-btn" id="ascii-btn-demo">⏱ Тест: 5 сек до 2027</button>
        </div>
      </div>
    `;

    const existingSvgs = Array.from(document.querySelectorAll("svg"));
    let targetSvg = null;
    let bestArea = 0;
    for (const svg of existingSvgs) {
      const rect = svg.getBoundingClientRect();
      const area = rect.width * rect.height;
      if (area > bestArea && rect.width >= 100 && rect.height >= 100) {
        bestArea = area;
        targetSvg = svg;
      }
    }

    if (targetSvg && targetSvg.parentNode) {
      targetSvg.style.display = "none";
      targetSvg.parentNode.insertBefore(widget, targetSvg);
    } else {
      const anchor = document.querySelector("header, main, section") || document.body;
      anchor.insertBefore(widget, anchor.firstChild);
    }

    startEngine(widget);
  }

  function startEngine(widget) {
    const canvas = widget.querySelector("#ascii-tree-canvas");
    const ctx = canvas.getContext("2d");
    const telemetryEl = widget.querySelector("#ascii-telemetry");
    const codeboxEl = widget.querySelector("#ascii-codebox");
    const btnRebuild = widget.querySelector("#ascii-btn-rebuild");
    const btnFirework = widget.querySelector("#ascii-btn-firework");
    const btnDemo = widget.querySelector("#ascii-btn-demo");

    let COLS = 68;
    const ROWS = 48;
    let cellW = 8;
    let cellH = 12;
    let fontSize = 11;

    let startTime = performance.now();
    let demoTargetMs = null;
    let celebrated = false;
    let yearBurstActive = 0;
    let totalBursts = 0;

    let treeNodes = [];
    let yearNodes = [];
    let rockets = [];
    let sparks = [];
    let snow = [];
    let currentYearShown = "";
    let nextAutoFirework = 0;

    function resize() {
      const wrapW = Math.max(300, Math.min(widget.clientWidth || 360, 720));
      COLS = wrapW < 460 ? 64 : 76;
      cellW = wrapW / COLS;
      cellH = cellW * 1.48;
      fontSize = Math.max(8, Math.floor(cellH * 0.92));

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
      for (let i = 0; i < 28; i++) {
        snow.push({
          x: Math.random() * COLS,
          y: Math.random() * ROWS,
          vy: 1.4 + Math.random() * 2.2,
          ch: Math.random() < 0.5 ? "." : "*",
        });
      }
    }

    function buildTreeGeometry() {
      treeNodes = [];
      const cx = Math.floor(COLS / 2);
      const starY = 5;

      // Star at crown
      const starOffsets = [
        [0, -1, "^"], [-1, 0, "<"], [0, 0, "*"], [1, 0, ">"], [0, 1, "v"],
        [-2, 0, "."], [2, 0, "."], [0, -2, "."],
      ];
      for (const [dx, dy, ch] of starOffsets) {
        treeNodes.push({
          tx: cx + dx, ty: starY + dy,
          sx: cx + (Math.random() - 0.5) * 18, sy: ROWS + 2 + Math.random() * 8,
          kind: "star", ch, phase: Math.random() * 6.28, delay: 1.55 + Math.random() * 0.35,
        });
      }

      // 6 spruce tiers (rows 7..27)
      const tiers = [
        { y0: 7, h: 4, w0: 1, w1: 5 },
        { y0: 10, h: 4, w0: 3, w1: 8 },
        { y0: 13, h: 4, w0: 5, w1: 11 },
        { y0: 16, h: 4, w0: 7, w1: 14 },
        { y0: 19, h: 5, w0: 9, w1: 17 },
        { y0: 23, h: 5, w0: 11, w1: 20 },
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
            if (!edge && Math.random() < 0.085) kind = "ornament";
            else if (edge) kind = "edge";

            const progressY = (28 - y) / 22;
            treeNodes.push({
              tx: x, ty: y,
              sx: cx + (Math.random() - 0.5) * 26,
              sy: ROWS + 1 + Math.random() * 10,
              kind,
              ch: edge ? (dx < 0 ? "/" : "\\") : CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)],
              colorIdx: Math.floor(Math.random() * 3),
              phase: Math.random() * 6.28,
              delay: progressY * 1.45 + Math.random() * 0.25,
            });
          }
        }
      }

      // Trunk (rows 28..30)
      for (let y = 28; y <= 30; y++) {
        for (let dx = -2; dx <= 2; dx++) {
          treeNodes.push({
            tx: cx + dx, ty: y,
            sx: cx + dx, sy: ROWS + 4,
            kind: "trunk",
            ch: Math.abs(dx) === 2 ? "|" : "#",
            phase: 0,
            delay: Math.random() * 0.25,
          });
        }
      }
    }

    function buildYearGeometry(yearStr, explodeOld) {
      if (explodeOld && yearNodes.length) {
        for (const n of yearNodes) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 6 + Math.random() * 14;
          sparks.push({
            x: n.tx, y: n.ty,
            vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 4,
            life: 0.9 + Math.random() * 0.6, maxLife: 1.5,
            color: Math.random() < 0.5 ? "#f5c451" : "#f97316",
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
      const startY = 33;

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
                sy: explodeOld ? startY + r - 8 - Math.random() * 8 : ROWS + 3 + Math.random() * 6,
                phase: Math.random() * 6.28,
                delay: explodeOld ? Math.random() * 0.35 : 0.6 + i * 0.12 + Math.random() * 0.2,
              });
            }
          }
        }
      }
    }

    function launchRocket(targetX, targetY, paletteMode) {
      const rx = targetX ?? (6 + Math.random() * (COLS - 12));
      // High-altitude bursts: near the top / crown of the tree (rows 2..13)
      const ry = targetY ?? (2 + Math.random() * 11);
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
      const colors =
        palette === "gold"
          ? ["#fff1b8", "#f5c451", "#d4af37", "#f97316"]
          : ["#ef4444", "#f97316", "#f5c451", "#fff1b8"];
      const count = 28 + Math.floor(Math.random() * 14);
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
        const spd = 5 + Math.random() * 13;
        sparks.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.72,
          life: 0.8 + Math.random() * 0.8,
          maxLife: 1.6,
          color: colors[i % colors.length],
          ch: FIRE_CHARS[i % FIRE_CHARS.length],
        });
      }
    }

    function launchSalvo() {
      const spots = [
        [COLS * 0.2, 5, "fire"],
        [COLS * 0.5, 3, "gold"],
        [COLS * 0.8, 5, "fire"],
        [COLS * 0.35, 9, "gold"],
        [COLS * 0.65, 9, "fire"],
      ];
      spots.forEach(([x, y, p], idx) => {
        setTimeout(() => launchRocket(x, y, p), idx * 170);
      });
    }

    function getTargetState() {
      const now = Date.now();
      const target = demoTargetMs ?? TARGET_MSK_MS;
      const diff = target - now;
      if (diff <= 0) {
        return { is2027: true, yearText: "2027", subText: "HAPPY NEW YEAR", remSec: 0 };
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
        subText: `${pad(d)}:${pad(h)}:${pad(m)}:${pad(s)}`,
        remSec: totalSec,
      };
    }

    function drawBitmap3x5(text, rowY, color, glowColor) {
      let totalW = 0;
      for (const ch of text) {
        const g = FONT_3X5[ch] || FONT_3X5[" "];
        totalW += g[0].length + 1;
      }
      totalW -= 1;
      let curX = Math.floor((COLS - totalW) / 2);

      ctx.fillStyle = color;
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 6;
      for (const ch of text) {
        const g = FONT_3X5[ch] || FONT_3X5[" "];
        for (let r = 0; r < g.length; r++) {
          for (let c = 0; c < g[r].length; c++) {
            if (g[r][c] === "1") {
              const sym = ch === ":" ? ":" : CODE_CHARS[(curX + r + c) % 4];
              ctx.fillText(sym, (curX + c + 0.5) * cellW, (rowY + r + 0.5) * cellH);
            }
          }
        }
        curX += g[0].length + 1;
      }
      ctx.shadowBlur = 0;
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

      if (elapsed > 2.2 && ts > nextAutoFirework) {
        launchRocket();
        nextAutoFirework = ts + (state.is2027 ? 1100 : 2600) + Math.random() * 1400;
      }

      // Clear background
      const wCss = canvas.clientWidth;
      const hCss = canvas.clientHeight;
      ctx.fillStyle = "#050b09";
      ctx.fillRect(0, 0, wCss, hCss);

      ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      let litCells = 0;

      // Snow
      ctx.fillStyle = "rgba(167, 243, 208, 0.28)";
      for (const s of snow) {
        s.y += s.vy * dt;
        if (s.y > ROWS) { s.y = 0; s.x = Math.random() * COLS; }
        ctx.fillText(s.ch, s.x * cellW, s.y * cellH);
      }

      // Tree nodes
      const cx = Math.floor(COLS / 2);
      for (const n of treeNodes) {
        const localT = Math.max(0, Math.min(1, (elapsed - n.delay) / 0.75));
        if (localT <= 0) continue;
        const ease = 1 - Math.pow(1 - localT, 3);
        const x = n.sx + (n.tx - n.sx) * ease;
        const y = n.sy + (n.ty - n.sy) * ease;

        if (n.kind === "star") {
          const pulse = 0.7 + 0.3 * Math.sin(elapsed * 5 + n.phase);
          ctx.fillStyle = `rgba(255, 241, 184, ${pulse})`;
          ctx.shadowColor = "#f5c451";
          ctx.shadowBlur = 10;
          ctx.fillText(n.ch, (x + 0.5) * cellW, (y + 0.5) * cellH);
          ctx.shadowBlur = 0;
        } else if (n.kind === "trunk") {
          ctx.fillStyle = "#92400e";
          ctx.fillText(n.ch, (x + 0.5) * cellW, (y + 0.5) * cellH);
        } else if (n.kind === "ornament") {
          const blink = 0.65 + 0.35 * Math.sin(elapsed * 4 + n.phase);
          const cols = ["#ef4444", "#f5c451", "#f97316"];
          ctx.fillStyle = cols[n.colorIdx];
          ctx.globalAlpha = blink;
          ctx.shadowColor = cols[n.colorIdx];
          ctx.shadowBlur = 6;
          ctx.fillText("O", (x + 0.5) * cellW, (y + 0.5) * cellH);
          ctx.shadowBlur = 0;
          ctx.globalAlpha = 1;
        } else {
          // 3D gold spiral garland check
          const normY = (n.ty - 7) / 21;
          const spiralPhase = normY * 14 - elapsed * 2.4;
          const spiralX = cx + Math.sin(spiralPhase) * (3 + normY * 16);
          const isGarland = Math.cos(spiralPhase) > 0 && Math.abs(n.tx - spiralX) < 1.35;

          if (isGarland && localT >= 0.95) {
            ctx.fillStyle = "#f5c451";
            ctx.shadowColor = "#f5c451";
            ctx.shadowBlur = 5;
            ctx.fillText("*", (x + 0.5) * cellW, (y + 0.5) * cellH);
            ctx.shadowBlur = 0;
          } else {
            const greens = ["#0d6e43", "#15803d", "#22c55e"];
            ctx.fillStyle = n.kind === "edge" ? "#34d399" : greens[(n.colorIdx + Math.floor(elapsed + n.phase)) % 3];
            const sym =
              n.kind === "edge"
                ? n.ch
                : CODE_CHARS[Math.floor(elapsed * 3 + n.phase * 10) % CODE_CHARS.length];
            ctx.fillText(sym, (x + 0.5) * cellW, (y + 0.5) * cellH);
          }
        }
        litCells += 1;
      }

      // Matrix Year (2026 -> 2027)
      const yElapsed = yearBurstActive ? (ts - yearBurstActive) / 1000 : elapsed;
      const yearColor = state.is2027 ? "#f5c451" : "#fff1b8";
      const yearGlow = state.is2027 ? "#f97316" : "#d4af37";
      ctx.shadowColor = yearGlow;
      ctx.shadowBlur = state.is2027 ? 10 : 6;
      for (const n of yearNodes) {
        const localT = Math.max(0, Math.min(1, (yElapsed - n.delay) / 0.55));
        if (localT <= 0) continue;
        const ease = 1 - Math.pow(1 - localT, 3);
        const x = n.sx + (n.tx - n.sx) * ease;
        const y = n.sy + (n.ty - n.sy) * ease;
        ctx.fillStyle = state.is2027 && Math.sin(elapsed * 6 + n.phase) > 0.65 ? "#f97316" : yearColor;
        const sym = CODE_CHARS[Math.floor(elapsed * 5 + n.phase * 7) % 6];
        ctx.fillText(sym, (x + 0.5) * cellW, (y + 0.5) * cellH);
        litCells += 1;
      }
      ctx.shadowBlur = 0;

      // Countdown DD:HH:MM:SS or HAPPY NEW YEAR
      const subColor = state.is2027 ? "#f97316" : state.remSec <= 10 ? "#ef4444" : "#34d399";
      drawBitmap3x5(state.subText, 41, subColor, subColor);

      // Rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const rk = rockets[i];
        rk.y += rk.vy * dt;
        rk.x += (rk.tx - rk.x) * Math.min(1, dt * 4);
        ctx.fillStyle = "#fff1b8";
        ctx.fillText("^", rk.x * cellW, rk.y * cellH);
        ctx.fillStyle = "rgba(249, 115, 22, 0.7)";
        ctx.fillText("|", rk.x * cellW, (rk.y + 1) * cellH);
        if (rk.y <= rk.ty) {
          burstAt(rk.x, rk.y, rk.palette);
          rockets.splice(i, 1);
        }
      }

      // Sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life -= dt;
        if (sp.life <= 0) { sparks.splice(i, 1); continue; }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 11 * dt;
        sp.vx *= 0.985;
        ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
        ctx.fillStyle = sp.color;
        ctx.fillText(sp.ch, sp.x * cellW, sp.y * cellH);
        litCells += 1;
      }
      ctx.globalAlpha = 1;

      // Update HUD every ~120ms
      const stage = elapsed < 2.1 ? "ASSEMBLE" : state.is2027 ? "HAPPY_2027" : "COUNTDOWN_MSK";
      telemetryEl.innerHTML = `
        <span>t <b>${elapsed.toFixed(1)}s</b></span>
        <span>stage <b>${stage}</b></span>
        <span>bursts <b>${totalBursts}</b></span>
        <span>sparks <b>${sparks.length}</b></span>
        <span>cells <b>${litCells}</b></span>
      `;
      const lines = [
        `# my-2027-party-hub / tree_2027.py`,
        `def render_tree(msk_now):`,
        `    assemble_spruce(tiers=6, spiral="gold")`,
        `    fireworks(altitude="crown", bursts=${totalBursts})`,
        `    return "${state.yearText}" + " | " + "${state.subText}"`,
      ];
      const activeIdx = stage === "ASSEMBLE" ? 2 : state.is2027 ? 3 : 4;
      codeboxEl.innerHTML = lines
        .map((l, idx) => (idx === activeIdx ? `<span class="hl">${l}</span>` : l))
        .join("\n");

      requestAnimationFrame(frame);
    }

    canvas.addEventListener("click", (e) => {
      const rect = canvas.getBoundingClientRect();
      const gx = ((e.clientX - rect.left) / rect.width) * COLS;
      const gy = Math.max(2, Math.min(18, ((e.clientY - rect.top) / rect.height) * ROWS));
      launchRocket(gx, gy);
    });

    btnRebuild.addEventListener("click", () => {
      startTime = performance.now();
      yearBurstActive = 0;
      buildTreeGeometry();
      buildYearGeometry(getTargetState().yearText, false);
    });

    btnFirework.addEventListener("click", () => {
      launchRocket();
      setTimeout(() => launchRocket(), 180);
    });

    btnDemo.addEventListener("click", () => {
      if (demoTargetMs === null) {
        demoTargetMs = Date.now() + 5500;
        celebrated = false;
        yearBurstActive = 0;
        buildYearGeometry("2026", false);
        btnDemo.classList.add("active");
        btnDemo.textContent = "↩ Вернуть время МСК";
      } else {
        demoTargetMs = null;
        celebrated = false;
        yearBurstActive = 0;
        buildYearGeometry(getTargetState().yearText, false);
        btnDemo.classList.remove("active");
        btnDemo.textContent = "⏱ Тест: 5 сек до 2027";
      }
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
