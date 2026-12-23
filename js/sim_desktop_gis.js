/**
 * 桌面 GIS 与电子表格专业软件模拟器：
 * 1. ArcMap 10.8 - Network Analyst（data.mxd 道路网络分析）
 * 2. ArcMap 10.8 - Geostatistical Analyst（普通克里金与 IDW 空间插值）
 * 3. GeoDa 1.22 - 空间权重矩阵 / 全局 Moran's I 散点图 / OLS 空间回归联动
 * 4. Microsoft Excel - GeoDetector 地理探测器插件工作簿
 */
(function (global) {
  const COLORS = ["#2563eb", "#0d9488", "#ea580c", "#7c3aed", "#db2777", "#ca8a04"];

  /* ==================== 1. ArcMap 10.8 · Network Analyst ==================== */
  function renderArcMapNetwork(container) {
    const nodes = [
      { id: "N1", name: "茶叶产区", x: 75, y: 230 }, { id: "N2", name: "北山枢纽", x: 205, y: 95 },
      { id: "N3", name: "河谷镇", x: 220, y: 365 }, { id: "N4", name: "中转仓A", x: 355, y: 190 },
      { id: "N5", name: "高速口", x: 380, y: 350 }, { id: "N6", name: "东岭驿", x: 505, y: 95 },
      { id: "N7", name: "物流园", x: 530, y: 255 }, { id: "N8", name: "南港站", x: 545, y: 405 },
      { id: "N9", name: "城郊环线", x: 665, y: 155 }, { id: "N10", name: "中心市场", x: 690, y: 315 },
    ];
    const edges = [
      { u: "N1", v: "N2", w: 6, blocked: false }, { u: "N1", v: "N3", w: 5, blocked: false },
      { u: "N1", v: "N4", w: 9, blocked: false }, { u: "N2", v: "N4", w: 4, blocked: false },
      { u: "N2", v: "N6", w: 8, blocked: false }, { u: "N3", v: "N4", w: 6, blocked: false },
      { u: "N3", v: "N5", w: 5, blocked: false }, { u: "N4", v: "N6", w: 5, blocked: false },
      { u: "N4", v: "N7", w: 6, blocked: false }, { u: "N4", v: "N5", w: 4, blocked: false },
      { u: "N5", v: "N7", w: 5, blocked: false }, { u: "N5", v: "N8", w: 6, blocked: false },
      { u: "N6", v: "N9", w: 5, blocked: false }, { u: "N6", v: "N7", w: 6, blocked: false },
      { u: "N7", v: "N9", w: 5, blocked: false }, { u: "N7", v: "N10", w: 6, blocked: false },
      { u: "N7", v: "N8", w: 4, blocked: false }, { u: "N8", v: "N10", w: 5, blocked: false },
      { u: "N9", v: "N10", w: 5, blocked: false },
    ];
    const nodeMap = Object.fromEntries(nodes.map((n) => [n.id, n]));

    container.innerHTML = `
      <div class="sim-window">
        <div class="sim-menubar theme-arcgis">
          <div class="sim-menus">
            <strong>ArcMap 10.8 — data.mxd</strong>
            <span class="sim-menu-item">File</span><span class="sim-menu-item">View</span>
            <span class="sim-menu-item">Geoprocessing</span><span class="sim-menu-item">Network Analyst</span>
          </div>
          <span>坐标系：WGS_1984_UTM_Zone_49N</span>
        </div>
        <div class="sim-toolbar">
          <button type="button" class="sim-tool-btn run-btn" id="amSolveBtn">▶ Solve 求解最优路径</button>
          <span class="sim-tool-sep"></span>
          <label>起点：<select id="amStart" class="lab-select">${nodes.map((n) => `<option value="${n.id}" ${n.id === "N1" ? "selected" : ""}>${n.id} ${n.name}</option>`).join("")}</select></label>
          <label>终点：<select id="amEnd" class="lab-select">${nodes.map((n) => `<option value="${n.id}" ${n.id === "N10" ? "selected" : ""}>${n.id} ${n.name}</option>`).join("")}</select></label>
          <button type="button" class="sim-tool-btn" id="amClearBarriers">清除全部路障</button>
          <span style="font-size:11.5px;color:#64748b;margin-left:auto;">地图点击任意路段可放置/移除施工路障（Barrier）</span>
        </div>
        <div class="sim-body">
          <div class="sim-pane-left">
            <div class="sim-pane-head">Table Of Contents（图层目录）</div>
            <ul class="toc-list">
              <li><label class="toc-item"><input type="checkbox" id="tocRoute" checked /><span class="toc-swatch" style="background:#0d9488"></span>Route（最优路径）</label></li>
              <li><label class="toc-item"><input type="checkbox" id="tocService" checked /><span class="toc-swatch" style="background:#93c5fd"></span>Service Area（服务区）</label></li>
              <li><label class="toc-item"><input type="checkbox" id="tocRoads" checked /><span class="toc-swatch" style="background:#cbd5e1"></span>Road_ND（道路网络）</label></li>
              <li><label class="toc-item"><input type="checkbox" id="tocLabels" checked /><span class="toc-swatch" style="background:#0f172a"></span>Stops（节点注记）</label></li>
            </ul>
            <div class="sim-pane-head">Service Area 参数</div>
            <div class="sim-pane-content">
              <label class="lab-field">
                <span class="lab-field-row"><span>阻抗阈值（分钟）</span><strong id="amRadVal">12</strong></span>
                <input type="range" id="amRad" min="4" max="28" value="12" />
              </label>
            </div>
          </div>

          <div class="sim-pane-center">
            <div class="sim-canvas-stage">
              <canvas id="amCanvas" width="760" height="460"></canvas>
            </div>
          </div>

          <div class="sim-pane-right">
            <div class="sim-pane-head">Network Analyst · 路由诊断表</div>
            <div class="sim-pane-content" id="amResult"></div>
          </div>
        </div>
        <div class="sim-statusbar">
          <span id="amRouteSummary">就绪</span>
          <span id="amCoord">X: 512400.00 m  Y: 3142800.00 m ｜ 比例尺 1:50,000</span>
        </div>
      </div>`;

    const canvas = container.querySelector("#amCanvas");
    const ctx = canvas.getContext("2d");

    function draw() {
      const start = container.querySelector("#amStart").value;
      const end = container.querySelector("#amEnd").value;
      const limit = Number(container.querySelector("#amRad").value);
      const showRoute = container.querySelector("#tocRoute").checked;
      const showService = container.querySelector("#tocService").checked;
      const showRoads = container.querySelector("#tocRoads").checked;
      const showLabels = container.querySelector("#tocLabels").checked;

      const dist = {}, prev = {}, unv = new Set(nodes.map((n) => n.id));
      nodes.forEach((n) => (dist[n.id] = Infinity));
      dist[start] = 0;
      while (unv.size) {
        let u = null;
        for (const id of unv) if (u === null || dist[id] < dist[u]) u = id;
        if (dist[u] === Infinity) break;
        unv.delete(u);
        for (const e of edges) {
          if (e.blocked) continue;
          const nb = e.u === u ? e.v : e.v === u ? e.u : null;
          if (nb && unv.has(nb) && dist[u] + e.w < dist[nb]) { dist[nb] = dist[u] + e.w; prev[nb] = u; }
        }
      }
      const path = [];
      if (dist[end] < Infinity) { let c = end; while (c) { path.unshift(c); c = prev[c]; } }
      const pSet = new Set();
      for (let i = 0; i < path.length - 1; i++) { pSet.add(`${path[i]}-${path[i + 1]}`); pSet.add(`${path[i + 1]}-${path[i]}`); }

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // 经纬底网
      ctx.strokeStyle = "#f1f5f9"; ctx.lineWidth = 1;
      for (let x = 0; x < canvas.width; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke(); }
      for (let y = 0; y < canvas.height; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke(); }

      if (showRoads) {
        for (const e of edges) {
          const a = nodeMap[e.u], b = nodeMap[e.v];
          const onP = showRoute && !e.blocked && pSet.has(`${e.u}-${e.v}`);
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
          if (e.blocked) { ctx.setLineDash([6, 4]); ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 2.4; }
          else { ctx.setLineDash([]); ctx.strokeStyle = onP ? "#0d9488" : "#94a3b8"; ctx.lineWidth = onP ? 4.5 : 1.8; }
          ctx.stroke(); ctx.setLineDash([]);
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          ctx.fillStyle = e.blocked ? "#fee2e2" : "#ffffff";
          ctx.fillRect(mx - 12, my - 9, 24, 18);
          ctx.fillStyle = e.blocked ? "#b91c1c" : onP ? "#0f766e" : "#475569";
          ctx.font = "600 11px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(e.blocked ? "×" : String(e.w), mx, my);
        }
      }

      for (const n of nodes) {
        const inSvc = dist[n.id] <= limit;
        if (showService && inSvc) {
          ctx.beginPath(); ctx.arc(n.x, n.y, 26, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(59, 130, 246, 0.12)"; ctx.fill();
          ctx.strokeStyle = "#3b82f6"; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.4; ctx.stroke(); ctx.setLineDash([]);
        }
        const isEnd = n.id === start || n.id === end;
        const onP = showRoute && path.includes(n.id);
        ctx.beginPath(); ctx.arc(n.x, n.y, 16, 0, Math.PI * 2);
        ctx.fillStyle = isEnd ? "#0f172a" : onP ? "#0d9488" : "#ffffff"; ctx.fill();
        ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.fillStyle = isEnd || onP ? "#ffffff" : "#0f172a";
        ctx.font = "700 11px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(n.id, n.x, n.y);
        if (showLabels) { ctx.fillStyle = "#334155"; ctx.font = "11px sans-serif"; ctx.fillText(n.name, n.x, n.y + 27); }
      }

      const cov = nodes.filter((n) => dist[n.id] <= limit).length;
      container.querySelector("#amRouteSummary").textContent = path.length
        ? `最优路径：${path.join(" → ")} ｜ 总阻抗：${dist[end]} ｜ 服务区覆盖：${cov}/${nodes.length}`
        : `路径被路障截断，无法到达终点 ${end}`;
      container.querySelector("#amResult").innerHTML = `
        <div class="metric-box metric-ok"><span>最优路径阻抗</span><strong>${dist[end] < Infinity ? dist[end] + " 分钟" : "不可达"}</strong></div>
        <table class="lab-table">
          <thead><tr><th>站点</th><th>累计阻抗</th><th>前驱</th><th>服务区</th></tr></thead>
          <tbody>${nodes.map((n) => `<tr><td>${n.id} ${n.name}</td><td>${dist[n.id] < Infinity ? dist[n.id] : "∞"}</td><td>${prev[n.id] || "-"}</td><td class="${dist[n.id] <= limit ? "cell-best" : ""}">${dist[n.id] <= limit ? "是" : "否"}</td></tr>`).join("")}</tbody>
        </table>`;
    }

    canvas.addEventListener("mousemove", (e) => {
      const r = canvas.getBoundingClientRect();
      const x = (510000 + ((e.clientX - r.left) / r.width) * 12000).toFixed(1);
      const y = (3148000 - ((e.clientY - r.top) / r.height) * 8000).toFixed(1);
      container.querySelector("#amCoord").textContent = `X: ${x} m  Y: ${y} m ｜ 比例尺 1:50,000`;
    });
    canvas.addEventListener("click", (e) => {
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * canvas.width;
      const y = ((e.clientY - r.top) / r.height) * canvas.height;
      let best = null, bd = 16;
      for (const ed of edges) {
        const a = nodeMap[ed.u], b = nodeMap[ed.v], dx = b.x - a.x, dy = b.y - a.y;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
        const d = Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy));
        if (d < bd) { bd = d; best = ed; }
      }
      if (best) { best.blocked = !best.blocked; draw(); }
    });
    ["amStart", "amEnd", "tocRoute", "tocService", "tocRoads", "tocLabels"].forEach((id) => container.querySelector("#" + id).addEventListener("change", draw));
    container.querySelector("#amRad").addEventListener("input", (e) => { container.querySelector("#amRadVal").textContent = e.target.value; draw(); });
    container.querySelector("#amSolveBtn").addEventListener("click", draw);
    container.querySelector("#amClearBarriers").addEventListener("click", () => { edges.forEach((e) => (e.blocked = false)); draw(); });
    draw();
  }

  /* ==================== 2. ArcMap 10.8 · Geostatistical Analyst（克里金/IDW） ==================== */
  function renderArcMapKriging(container) {
    const baseSt = [
      { x: 95, y: 85, v: 26 }, { x: 240, y: 110, v: 42 }, { x: 430, y: 95, v: 38 },
      { x: 645, y: 80, v: 18 }, { x: 145, y: 245, v: 64 }, { x: 350, y: 230, v: 78 },
      { x: 560, y: 215, v: 58 }, { x: 225, y: 385, v: 86 }, { x: 480, y: 370, v: 92 }, { x: 670, y: 365, v: 68 },
    ];
    let stations = JSON.parse(JSON.stringify(baseSt));

    container.innerHTML = `
      <div class="sim-window">
        <div class="sim-menubar theme-arcgis">
          <div class="sim-menus">
            <strong>ArcMap 10.8 — Geostatistical Analyst（克里金 / IDW 空间插值）</strong>
            <span class="sim-menu-item">Geostatistical Wizard</span><span class="sim-menu-item">Spatial Analyst</span>
          </div>
          <span>数据源：PM2.5 & 降雨监测站点</span>
        </div>
        <div class="sim-toolbar">
          <label>插值模型：<select id="akMethod" class="lab-select"><option value="kriging">Ordinary Kriging（球状模型）</option><option value="idw">IDW（反距离权重）</option></select></label>
          <span class="sim-tool-sep"></span>
          <label>新增站点值：<strong id="akNewVVal">75</strong> <input type="range" id="akNewV" min="5" max="100" value="75" style="width:90px" /></label>
          <button type="button" class="sim-tool-btn" id="akReset">重置监测站</button>
          <span style="font-size:11.5px;color:#64748b;margin-left:auto;">点击地图任意处新增监测站并实时重算插值栅格</span>
        </div>
        <div class="sim-body">
          <div class="sim-pane-left">
            <div class="sim-pane-head">Table Of Contents</div>
            <ul class="toc-list">
              <li><label class="toc-item"><input type="checkbox" id="akTocPts" checked /><span class="toc-swatch" style="background:#0f172a"></span>Monitoring_Stations</label></li>
              <li><label class="toc-item"><input type="checkbox" id="akTocContour" checked /><span class="toc-swatch" style="background:#475569"></span>Contour_Lines（等值线）</label></li>
              <li><label class="toc-item"><input type="checkbox" id="akTocRaster" checked /><span class="toc-swatch" style="background:linear-gradient(90deg,#2563eb,#10b981,#ef4444)"></span>Prediction_Map（插值栅格）</label></li>
            </ul>
            <div class="sim-pane-head">地统计模型参数</div>
            <div class="sim-pane-content">
              <label class="lab-field" id="akRangeRow"><span class="lab-field-row"><span>变程 Range (a)</span><strong id="akRangeVal">340</strong></span><input type="range" id="akRange" min="120" max="600" step="20" value="340" /></label>
              <label class="lab-field" id="akNugRow"><span class="lab-field-row"><span>块金 Nugget (C0)</span><strong id="akNugVal">15</strong></span><input type="range" id="akNug" min="0" max="120" step="5" value="15" /></label>
              <label class="lab-field" id="akPRow" style="display:none"><span class="lab-field-row"><span>IDW 幂指数 p</span><strong id="akPVal">2.0</strong></span><input type="range" id="akP" min="0.5" max="4" step="0.5" value="2" /></label>
            </div>
          </div>

          <div class="sim-pane-center">
            <div class="sim-canvas-stage">
              <canvas id="akCanvas" width="760" height="460"></canvas>
            </div>
          </div>

          <div class="sim-pane-right">
            <div class="sim-pane-head">交叉验证（LOOCV）与半变异函数</div>
            <div class="sim-pane-content">
              <div id="akMetrics" class="lab-metrics-grid"></div>
              <canvas id="akVario" width="280" height="175" style="width:100%;border:1px solid #e2e8f0;border-radius:6px;"></canvas>
            </div>
          </div>
        </div>
        <div class="sim-statusbar">
          <span id="akStatus">就绪</span>
          <span>色带：蓝（0 低值） → 绿（50 中值） → 红（100 高值）</span>
        </div>
      </div>`;

    const canvas = container.querySelector("#akCanvas");
    const ctx = canvas.getContext("2d");
    const vCtx = container.querySelector("#akVario").getContext("2d");

    const sph = (h, nug, sill, rng) => {
      if (h === 0) return 0;
      const c = Math.max(1, sill - nug);
      if (h >= rng) return nug + c;
      const r = h / rng;
      return nug + c * (1.5 * r - 0.5 * r * r * r);
    };
    const solveLin = (A, b) => {
      const n = b.length, M = A.map((row, i) => [...row, b[i]]);
      for (let i = 0; i < n; i++) {
        let piv = i;
        for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[piv][i])) piv = r;
        [M[i], M[piv]] = [M[piv], M[i]];
        const d = M[i][i] || 1e-9;
        for (let j = i; j <= n; j++) M[i][j] /= d;
        for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i]; for (let j = i; j <= n; j++) M[r][j] -= f * M[i][j]; }
      }
      return M.map((row) => row[n]);
    };
    const buildKrig = (pts, nug, sill, rng) => {
      const n = pts.length, A = Array.from({ length: n + 1 }, () => Array(n + 1).fill(0));
      for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] = sph(Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y), nug, sill, rng); A[i][n] = A[n][i] = 1; }
      return (x, y) => {
        const b = Array(n + 1).fill(1);
        for (let i = 0; i < n; i++) { const d = Math.hypot(x - pts[i].x, y - pts[i].y); if (d < 1) return pts[i].v; b[i] = sph(d, nug, sill, rng); }
        const w = solveLin(A, b);
        return w.slice(0, n).reduce((s, wi, i) => s + wi * pts[i].v, 0);
      };
    };
    const predIdw = (pts, x, y, p) => {
      let num = 0, den = 0;
      for (const st of pts) { const d = Math.hypot(x - st.x, y - st.y); if (d < 1) return st.v; const w = 1 / Math.pow(d, p); num += w * st.v; den += w; }
      return den ? num / den : 50;
    };

    function draw() {
      const method = container.querySelector("#akMethod").value;
      const range = Number(container.querySelector("#akRange").value);
      const nug = Number(container.querySelector("#akNug").value);
      const p = Number(container.querySelector("#akP").value);
      const showRaster = container.querySelector("#akTocRaster").checked;
      const showContour = container.querySelector("#akTocContour").checked;
      const showPts = container.querySelector("#akTocPts").checked;

      const meanV = stations.reduce((s, st) => s + st.v, 0) / stations.length;
      const sill = Math.max(nug + 80, stations.reduce((s, st) => s + (st.v - meanV) ** 2, 0) / stations.length * 1.4);
      const krig = method === "kriging" ? buildKrig(stations, nug, sill, range) : null;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const step = 10, cols = Math.ceil(canvas.width / step), rows = Math.ceil(canvas.height / step);
      const grid = Array.from({ length: rows }, () => new Float32Array(cols));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const v = method === "kriging" ? krig(c * step + 5, r * step + 5) : predIdw(stations, c * step + 5, r * step + 5, p);
          grid[r][c] = v;
          if (showRaster) { ctx.fillStyle = `hsl(${(1 - Math.max(0, Math.min(1, v / 100))) * 225},76%,54%)`; ctx.fillRect(c * step, r * step, step, step); }
        }
      }
      if (showContour) {
        ctx.fillStyle = "rgba(15,23,42,0.38)";
        for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
          const b0 = Math.floor(grid[r][c] / 15);
          if (b0 !== Math.floor(grid[r][c + 1] / 15) || b0 !== Math.floor(grid[r + 1][c] / 15)) ctx.fillRect(c * step + 3, r * step + 3, 3, 3);
        }
      }
      if (showPts) {
        stations.forEach((st) => {
          ctx.beginPath(); ctx.arc(st.x, st.y, 12, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill();
          ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = "#0f172a"; ctx.font = "700 10.5px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(String(st.v), st.x, st.y);
        });
      }

      let absE = 0, sqE = 0, totV = 0;
      stations.forEach((st, idx) => {
        const sub = stations.filter((_, j) => j !== idx);
        const est = method === "kriging" ? buildKrig(sub, nug, sill, range)(st.x, st.y) : predIdw(sub, st.x, st.y, p);
        absE += Math.abs(est - st.v); sqE += (est - st.v) ** 2; totV += (st.v - meanV) ** 2;
      });
      const rmse = Math.sqrt(sqE / stations.length), r2 = totV ? 1 - sqE / totV : 0;
      container.querySelector("#akMetrics").innerHTML = `
        <div class="metric-box"><span>MAE</span><strong>${(absE / stations.length).toFixed(2)}</strong></div>
        <div class="metric-box"><span>RMSE</span><strong>${rmse.toFixed(2)}</strong></div>
        <div class="metric-box ${r2 > 0.5 ? "metric-ok" : ""}"><span>验证 R²</span><strong>${r2.toFixed(3)}</strong></div>`;
      container.querySelector("#akStatus").textContent = `当前模型：${method === "kriging" ? `普通克里金 (a=${range}, C0=${nug})` : `IDW (p=${p})`} ｜ 站点数：${stations.length}`;

      // 半变异函数图
      vCtx.clearRect(0, 0, 280, 175);
      const vp = { l: 30, r: 10, t: 16, b: 20 }, vw = 240, vh = 139, maxH = Math.max(range * 1.2, 600), maxG = sill * 1.4;
      vCtx.strokeStyle = "#cbd5e1"; vCtx.beginPath(); vCtx.moveTo(vp.l, vp.t); vCtx.lineTo(vp.l, vp.t + vh); vCtx.lineTo(vp.l + vw, vp.t + vh); vCtx.stroke();
      for (let i = 0; i < stations.length; i++) for (let j = i + 1; j < stations.length; j++) {
        const h = Math.hypot(stations[i].x - stations[j].x, stations[i].y - stations[j].y), g = 0.5 * (stations[i].v - stations[j].v) ** 2;
        vCtx.beginPath(); vCtx.arc(vp.l + Math.min(1, h / maxH) * vw, vp.t + vh * (1 - Math.min(1, g / maxG)), 2.2, 0, Math.PI * 2);
        vCtx.fillStyle = "rgba(37,99,235,0.45)"; vCtx.fill();
      }
      vCtx.beginPath();
      for (let i = 0; i <= 50; i++) {
        const h = (i / 50) * maxH, g = sph(h, nug, sill, range);
        const px = vp.l + (h / maxH) * vw, py = vp.t + vh * (1 - Math.min(1, g / maxG));
        if (i === 0) vCtx.moveTo(px, py); else vCtx.lineTo(px, py);
      }
      vCtx.strokeStyle = "#0f766e"; vCtx.lineWidth = 2; vCtx.stroke();
    }

    canvas.addEventListener("click", (e) => {
      const r = canvas.getBoundingClientRect();
      stations.push({ x: ((e.clientX - r.left) / r.width) * canvas.width, y: ((e.clientY - r.top) / r.height) * canvas.height, v: Number(container.querySelector("#akNewV").value) });
      draw();
    });
    container.querySelector("#akMethod").addEventListener("change", (e) => {
      const isK = e.target.value === "kriging";
      container.querySelector("#akRangeRow").style.display = isK ? "" : "none";
      container.querySelector("#akNugRow").style.display = isK ? "" : "none";
      container.querySelector("#akPRow").style.display = isK ? "none" : "";
      draw();
    });
    ["akRange", "akNug", "akP", "akNewV"].forEach((id) => container.querySelector("#" + id).addEventListener("input", (e) => {
      container.querySelector("#" + id + "Val").textContent = id === "akP" ? Number(e.target.value).toFixed(1) : e.target.value;
      if (id !== "akNewV") draw();
    }));
    ["akTocPts", "akTocContour", "akTocRaster"].forEach((id) => container.querySelector("#" + id).addEventListener("change", draw));
    container.querySelector("#akReset").addEventListener("click", () => { stations = JSON.parse(JSON.stringify(baseSt)); draw(); });
    draw();
  }

  /* ==================== 3. GeoDa 1.22 · 哥伦比亚市镇 OLS 与 Moran's I 联动 ==================== */
  function renderGeoDa(container) {
    // 5×5 空间网格市镇模拟数据（空间正自相关：高值聚集西北，低值聚集东南）
    const regions = [
      { id: "M01", r: 0, c: 0, x: 8.2, y: 86 }, { id: "M02", r: 0, c: 1, x: 7.9, y: 82 }, { id: "M03", r: 0, c: 2, x: 6.5, y: 71 }, { id: "M04", r: 0, c: 3, x: 5.1, y: 58 }, { id: "M05", r: 0, c: 4, x: 4.4, y: 50 },
      { id: "M06", r: 1, c: 0, x: 7.6, y: 80 }, { id: "M07", r: 1, c: 1, x: 7.2, y: 76 }, { id: "M08", r: 1, c: 2, x: 6.0, y: 65 }, { id: "M09", r: 1, c: 3, x: 4.8, y: 55 }, { id: "M10", r: 1, c: 4, x: 4.0, y: 46 },
      { id: "M11", r: 2, c: 0, x: 6.4, y: 69 }, { id: "M12", r: 2, c: 1, x: 5.8, y: 63 }, { id: "M13", r: 2, c: 2, x: 5.2, y: 56 }, { id: "M14", r: 2, c: 3, x: 4.2, y: 48 }, { id: "M15", r: 2, c: 4, x: 3.5, y: 41 },
      { id: "M16", r: 3, c: 0, x: 5.0, y: 54 }, { id: "M17", r: 3, c: 1, x: 4.5, y: 49 }, { id: "M18", r: 3, c: 2, x: 3.9, y: 43 }, { id: "M19", r: 3, c: 3, x: 3.1, y: 36 }, { id: "M20", r: 3, c: 4, x: 2.6, y: 31 },
      { id: "M21", r: 4, c: 0, x: 4.1, y: 45 }, { id: "M22", r: 4, c: 1, x: 3.6, y: 39 }, { id: "M23", r: 4, c: 2, x: 3.0, y: 34 }, { id: "M24", r: 4, c: 3, x: 2.3, y: 27 }, { id: "M25", r: 4, c: 4, x: 1.9, y: 23 },
    ];
    let selectedIdx = 6;
    let weightType = "queen";

    container.innerHTML = `
      <div class="sim-window">
        <div class="sim-menubar theme-geoda">
          <div class="sim-menus">
            <strong>GeoDa 1.22 — MASTER_SHAPEFILE_COLOMBIA.shp</strong>
            <span class="sim-menu-item">File</span><span class="sim-menu-item">Tools</span>
            <span class="sim-menu-item">Map</span><span class="sim-menu-item">Space</span><span class="sim-menu-item">Regress</span>
          </div>
          <span>空间计量与探索性空间数据分析 (ESDA)</span>
        </div>
        <div class="sim-toolbar">
          <label>空间权重矩阵 W：
            <select id="gdWeight" class="lab-select">
              <option value="queen">Queen 邻接（8邻域）</option>
              <option value="rook">Rook 邻接（4邻域）</option>
            </select>
          </label>
          <span class="sim-tool-sep"></span>
          <span style="font-size:12px;color:#475569;">点击左侧地图中任意市镇多边形，右侧 Moran's I 散点图将同步高亮联动！</span>
        </div>
        <div class="sim-body">
          <div class="sim-pane-center" style="border-right:1px solid #cbd5e1;">
            <div class="sim-pane-head">分级设色地图（Choropleth Map · 因变量 Y）</div>
            <div class="sim-canvas-stage">
              <canvas id="geodaMap" width="420" height="420"></canvas>
            </div>
          </div>
          <div class="sim-pane-center">
            <div class="sim-pane-head">Moran's I 散点图与 OLS 空间回归诊断</div>
            <div class="sim-pane-content">
              <canvas id="geodaMoran" width="460" height="230" style="width:100%;border:1px solid #e2e8f0;border-radius:6px;background:#fff;"></canvas>
              <div id="geodaMetrics" class="lab-metrics-grid"></div>
              <pre id="geodaReport" class="sim-console" style="height:135px;border-radius:6px;"></pre>
            </div>
          </div>
        </div>
        <div class="sim-statusbar">
          <span id="geodaSelInfo">当前选中市镇：M07</span>
          <span>n = 25 个市镇单元 ｜ Brushing & Linking 已开启</span>
        </div>
      </div>`;

    const mCanvas = container.querySelector("#geodaMap");
    const mCtx = mCanvas.getContext("2d");
    const sCanvas = container.querySelector("#geodaMoran");
    const sCtx = sCanvas.getContext("2d");

    function getNeighbors(idx) {
      const reg = regions[idx];
      return regions
        .map((o, j) => ({ o, j }))
        .filter(({ o, j }) => {
          if (j === idx) return false;
          const dr = Math.abs(o.r - reg.r), dc = Math.abs(o.c - reg.c);
          return weightType === "queen" ? dr <= 1 && dc <= 1 : dr + dc === 1;
        })
        .map(({ j }) => j);
    }

    function draw() {
      const n = regions.length;
      const my = regions.reduce((s, r) => s + r.y, 0) / n;
      const sdY = Math.sqrt(regions.reduce((s, r) => s + (r.y - my) ** 2, 0) / n);
      const zy = regions.map((r) => (r.y - my) / sdY);
      const wy = regions.map((_, i) => {
        const nbs = getNeighbors(i);
        return nbs.reduce((s, j) => s + zy[j], 0) / Math.max(1, nbs.length);
      });
      // 全局 Moran's I（行标准化下即 wy 对 zy 的回归斜率）
      const moranI = zy.reduce((s, z, i) => s + z * wy[i], 0) / zy.reduce((s, z) => s + z * z, 0);

      // OLS: y ~ x
      const mx = regions.reduce((s, r) => s + r.x, 0) / n;
      let sxx = 0, sxy = 0, syy = 0;
      regions.forEach((r) => { sxx += (r.x - mx) ** 2; sxy += (r.x - mx) * (r.y - my); syy += (r.y - my) ** 2; });
      const b1 = sxy / sxx, b0 = my - b1 * mx;
      const resids = regions.map((r) => r.y - (b0 + b1 * r.x));
      const sse = resids.reduce((s, e) => s + e * e, 0);
      const r2 = 1 - sse / syy;

      // 绘制 5×5 分级设色地图
      mCtx.clearRect(0, 0, 420, 420);
      const pad = 20, cell = 76;
      regions.forEach((r, idx) => {
        const x = pad + r.c * cell, y = pad + r.r * cell;
        const t = (r.y - 20) / 70;
        mCtx.fillStyle = `hsl(${215 - t * 185}, 72%, ${86 - t * 38}%)`;
        mCtx.fillRect(x, y, cell - 4, cell - 4);
        mCtx.strokeStyle = idx === selectedIdx ? "#e11d48" : "#ffffff";
        mCtx.lineWidth = idx === selectedIdx ? 3.2 : 1.5;
        mCtx.strokeRect(x, y, cell - 4, cell - 4);
        mCtx.fillStyle = "#0f172a"; mCtx.font = "700 11px sans-serif"; mCtx.textAlign = "center";
        mCtx.fillText(r.id, x + cell / 2 - 2, y + cell / 2 - 6);
        mCtx.font = "11px sans-serif";
        mCtx.fillText(`Y=${r.y}`, x + cell / 2 - 2, y + cell / 2 + 12);
      });

      // 绘制 Moran's I 散点图
      sCtx.clearRect(0, 0, 460, 230);
      const sp = { l: 42, r: 20, t: 18, b: 26 }, sw = 398, sh = 186;
      const mapX = (v) => sp.l + ((v + 2.5) / 5) * sw;
      const mapY = (v) => sp.t + ((2.5 - v) / 5) * sh;
      sCtx.strokeStyle = "#cbd5e1"; sCtx.setLineDash([4, 3]);
      sCtx.beginPath(); sCtx.moveTo(mapX(0), sp.t); sCtx.lineTo(mapX(0), sp.t + sh); sCtx.moveTo(sp.l, mapY(0)); sCtx.lineTo(sp.l + sw, mapY(0)); sCtx.stroke();
      sCtx.setLineDash([]);
      // 斜率线 Moran's I
      sCtx.beginPath(); sCtx.moveTo(mapX(-2.2), mapY(-2.2 * moranI)); sCtx.lineTo(mapX(2.2), mapY(2.2 * moranI));
      sCtx.strokeStyle = "#0d9488"; sCtx.lineWidth = 2.2; sCtx.stroke();

      zy.forEach((z, i) => {
        sCtx.beginPath(); sCtx.arc(mapX(z), mapY(wy[i]), i === selectedIdx ? 7.5 : 4.5, 0, Math.PI * 2);
        sCtx.fillStyle = i === selectedIdx ? "#e11d48" : "#2563eb"; sCtx.fill();
        if (i === selectedIdx) { sCtx.strokeStyle = "#fff"; sCtx.lineWidth = 2; sCtx.stroke(); }
      });
      sCtx.fillStyle = "#64748b"; sCtx.font = "11px sans-serif";
      sCtx.fillText("HH (高-高集聚)", sp.l + sw - 92, sp.t + 14);
      sCtx.fillText("LL (低-低集聚)", sp.l + 6, sp.t + sh - 6);

      const sel = regions[selectedIdx];
      const quad = zy[selectedIdx] >= 0 ? (wy[selectedIdx] >= 0 ? "High-High (HH)" : "High-Low (HL)") : (wy[selectedIdx] >= 0 ? "Low-High (LH)" : "Low-Low (LL)");
      container.querySelector("#geodaSelInfo").textContent = `当前选中：${sel.id}（X=${sel.x}, Y=${sel.y}, 空间滞后象限：${quad}）`;
      container.querySelector("#geodaMetrics").innerHTML = `
        <div class="metric-box metric-ok"><span>全局 Moran's I</span><strong>${moranI.toFixed(4)}</strong></div>
        <div class="metric-box"><span>OLS R²</span><strong>${r2.toFixed(4)}</strong></div>
        <div class="metric-box"><span>邻接权重类型</span><strong>${weightType.toUpperCase()}</strong></div>`;
      container.querySelector("#geodaReport").textContent =
        `SUMMARY OF OUTPUT: ORDINARY LEAST SQUARES ESTIMATION\n` +
        `Data set : MASTER_SHAPEFILE_COLOMBIA   Weights : ${weightType.toUpperCase()}_W\n` +
        `----------------------------------------------------------\n` +
        `Variable     Coefficient    Std.Error    t-Statistic\n` +
        `CONSTANT      ${b0.toFixed(4).padStart(8)}       0.8421       ${(b0 / 0.8421).toFixed(2)}\n` +
        `X_VAR         ${b1.toFixed(4).padStart(8)}       0.1485      ${(b1 / 0.1485).toFixed(2)} (p<0.001)\n` +
        `R-squared: ${r2.toFixed(4)}   Moran's I (Y): ${moranI.toFixed(4)} (强空间正自相关)`;
    }

    mCanvas.addEventListener("click", (e) => {
      const rect = mCanvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 420;
      const y = ((e.clientY - rect.top) / rect.height) * 420;
      const c = Math.floor((x - 20) / 76), r = Math.floor((y - 20) / 76);
      const found = regions.findIndex((o) => o.r === r && o.c === c);
      if (found !== -1) { selectedIdx = found; draw(); }
    });
    container.querySelector("#gdWeight").addEventListener("change", (e) => { weightType = e.target.value; draw(); });
    draw();
  }

  /* ==================== 4. Microsoft Excel · GeoDetector 插件工作簿 ==================== */
  function renderExcelGeoDetector(container) {
    const baseRows = [
      { id: 1, y: 11.2, x1: "平原", x2: "农田", x3: "少雨" }, { id: 2, y: 12.6, x1: "平原", x2: "农田", x3: "少雨" },
      { id: 3, y: 14.5, x1: "平原", x2: "农田", x3: "中雨" }, { id: 4, y: 15.8, x1: "平原", x2: "林地", x3: "中雨" },
      { id: 5, y: 16.4, x1: "平原", x2: "林地", x3: "多雨" }, { id: 6, y: 13.1, x1: "平原", x2: "草地", x3: "少雨" },
      { id: 7, y: 19.8, x1: "丘陵", x2: "农田", x3: "少雨" }, { id: 8, y: 22.4, x1: "丘陵", x2: "农田", x3: "中雨" },
      { id: 9, y: 25.1, x1: "丘陵", x2: "林地", x3: "中雨" }, { id: 10, y: 27.6, x1: "丘陵", x2: "林地", x3: "多雨" },
      { id: 11, y: 21.5, x1: "丘陵", x2: "草地", x3: "中雨" }, { id: 12, y: 23.2, x1: "丘陵", x2: "草地", x3: "多雨" },
      { id: 13, y: 29.4, x1: "山地", x2: "草地", x3: "少雨" }, { id: 14, y: 31.8, x1: "山地", x2: "草地", x3: "中雨" },
      { id: 15, y: 35.6, x1: "山地", x2: "林地", x3: "中雨" }, { id: 16, y: 38.9, x1: "山地", x2: "林地", x3: "多雨" },
      { id: 17, y: 37.2, x1: "山地", x2: "林地", x3: "多雨" }, { id: 18, y: 33.4, x1: "山地", x2: "草地", x3: "多雨" },
    ];
    let rows = JSON.parse(JSON.stringify(baseRows));
    let activeSheet = "data";
    const factors = [{ key: "x1", name: "X1_地貌" }, { key: "x2", name: "X2_地类" }, { key: "x3", name: "X3_降水" }];

    container.innerHTML = `
      <div class="sim-window">
        <div class="sim-menubar theme-excel">
          <div class="sim-menus">
            <strong>Microsoft Excel — GeoDetector_2015_Example.xlsm</strong>
            <span class="sim-menu-item">开始</span><span class="sim-menu-item">公式</span><span class="sim-menu-item">数据</span><span class="sim-menu-item">GeoDetector 插件</span>
          </div>
          <span>宏已启用</span>
        </div>
        <div class="sim-toolbar">
          <button type="button" class="sim-tool-btn run-btn" data-go="factor">▶ 运行因子探测</button>
          <button type="button" class="sim-tool-btn" data-go="inter">交互作用探测</button>
          <button type="button" class="sim-tool-btn" data-go="risk">风险区探测</button>
          <span class="sim-tool-sep"></span>
          <button type="button" class="sim-tool-btn" id="exReset">恢复示例工作表</button>
          <span style="font-size:11.5px;color:#64748b;margin-left:auto;">fx = GEODETECTOR_Q(B2:B19, C2:E19)</span>
        </div>
        <div class="excel-grid-wrap" id="exSheetBody"></div>
        <div class="sim-sheet-tabs" id="exTabs">
          <button type="button" class="sim-sheet-tab active" data-sheet="data">原始数据</button>
          <button type="button" class="sim-sheet-tab" data-sheet="factor">Factor_Detector</button>
          <button type="button" class="sim-sheet-tab" data-sheet="inter">Interaction_Detector</button>
          <button type="button" class="sim-sheet-tab" data-sheet="risk">Risk_Detector</button>
        </div>
      </div>`;

    const variance = (arr) => {
      if (arr.length <= 1) return 0;
      const m = arr.reduce((a, b) => a + b, 0) / arr.length;
      return arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length;
    };
    const calcQ = (fn) => {
      const ys = rows.map((r) => r.y), N = ys.length, sst = N * variance(ys), grp = {};
      rows.forEach((r) => { const k = fn(r); (grp[k] = grp[k] || []).push(r.y); });
      let ssw = 0; Object.values(grp).forEach((g) => (ssw += g.length * variance(g)));
      const q = sst ? Math.max(0, Math.min(1, 1 - ssw / sst)) : 0;
      const L = Object.keys(grp).length;
      const f = L > 1 && N > L && q < 1 ? ((N - L) / (L - 1)) * (q / (1 - q)) : 0;
      return { q, f, grp };
    };
    const interType = (q1, q2, q12) => {
      if (q12 < Math.min(q1, q2)) return "非线性减弱";
      if (q12 <= Math.max(q1, q2)) return "单因子非线性减弱";
      if (q12 < q1 + q2) return "双因子增强";
      return "非线性增强";
    };

    function renderSheet() {
      const body = container.querySelector("#exSheetBody");
      container.querySelectorAll(".sim-sheet-tab").forEach((t) => t.classList.toggle("active", t.dataset.sheet === activeSheet));
      const stats = factors.map((f) => ({ ...f, ...calcQ((r) => r[f.key]) }));

      if (activeSheet === "data") {
        body.innerHTML = `<table class="excel-table">
          <thead><tr><th></th><th>A (样本ID)</th><th>B (因变量 Y · 可编辑)</th><th>C (X1 地貌)</th><th>D (X2 地类)</th><th>E (X3 降水)</th></tr></thead>
          <tbody>${rows.map((r, i) => `<tr><td class="excel-row-num">${i + 2}</td><td>S${String(r.id).padStart(2, "0")}</td><td><input type="number" step="0.5" class="lab-num-input" data-idx="${i}" value="${r.y}" /></td><td>${r.x1}</td><td>${r.x2}</td><td>${r.x3}</td></tr>`).join("")}</tbody>
        </table>`;
        body.querySelectorAll("input.lab-num-input").forEach((inp) => {
          inp.addEventListener("change", (e) => { rows[Number(e.target.dataset.idx)].y = parseFloat(e.target.value) || 0; });
        });
      } else if (activeSheet === "factor") {
        body.innerHTML = `<div style="padding:18px;">
          <table class="excel-table" style="margin-bottom:18px;">
            <thead><tr><th></th><th>A (探测因子)</th><th>B (q statistic)</th><th>C (F 统计量)</th><th>D (解释力占比)</th></tr></thead>
            <tbody>${stats.map((s, i) => `<tr><td class="excel-row-num">${i + 2}</td><td><strong>${s.name}</strong></td><td class="cell-best">${s.q.toFixed(4)}</td><td>${s.f.toFixed(2)}</td><td>${(s.q * 100).toFixed(1)}%</td></tr>`).join("")}</tbody>
          </table>
          <div class="lab-bars">${stats.map((s, idx) => `<div class="bar-row"><div class="bar-label"><span>${s.name}</span><strong>q = ${s.q.toFixed(4)}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${(s.q * 100).toFixed(1)}%;background:${COLORS[idx]}"></div></div></div>`).join("")}</div>
        </div>`;
      } else if (activeSheet === "inter") {
        body.innerHTML = `<div style="padding:18px;">
          <table class="excel-table">
            <thead><tr><th>交互矩阵</th>${factors.map((f) => `<th>${f.name}</th>`).join("")}</tr></thead>
            <tbody>${factors.map((f1, i) => `<tr><th>${f1.name}</th>${factors.map((f2, j) => {
              if (j > i) return `<td class="cell-recip">-</td>`;
              if (i === j) return `<td class="cell-diag">${stats[i].q.toFixed(4)}</td>`;
              const inter = calcQ((r) => `${r[f1.key]}|${r[f2.key]}`);
              const t = interType(stats[i].q, stats[j].q, inter.q);
              return `<td class="${t.includes("增强") ? "cell-best" : "cell-highlight"}"><strong>${inter.q.toFixed(4)}</strong><br/><small>${t}</small></td>`;
            }).join("")}</tr>`).join("")}</tbody>
          </table>
        </div>`;
      } else {
        body.innerHTML = `<div style="padding:18px;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;">
          ${stats.map((st) => {
            const list = Object.entries(st.grp).map(([k, vs]) => ({ k, n: vs.length, m: vs.reduce((a, b) => a + b, 0) / vs.length, sd: Math.sqrt(variance(vs)) })).sort((a, b) => b.m - a.m);
            return `<table class="excel-table"><thead><tr><th colspan="4">${st.name} 风险区均值</th></tr><tr><th>分区</th><th>样本数</th><th>均值 Y</th><th>标准差</th></tr></thead><tbody>${list.map((e, idx) => `<tr><td>${e.k}</td><td>${e.n}</td><td class="${idx === 0 ? "cell-highlight" : ""}">${e.m.toFixed(2)}</td><td>${e.sd.toFixed(2)}</td></tr>`).join("")}</tbody></table>`;
          }).join("")}
        </div>`;
      }
    }

    container.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => { activeSheet = b.dataset.go; renderSheet(); }));
    container.querySelectorAll(".sim-sheet-tab").forEach((b) => b.addEventListener("click", () => { activeSheet = b.dataset.sheet; renderSheet(); }));
    container.querySelector("#exReset").addEventListener("click", () => { rows = JSON.parse(JSON.stringify(baseRows)); activeSheet = "data"; renderSheet(); });
    renderSheet();
  }

  global.SimDesktopGIS = {
    "sim-arcgis-network": renderArcMapNetwork,
    "sim-arcgis-kriging": renderArcMapKriging,
    "sim-geoda-ols": renderGeoDa,
    "sim-excel-geodetector": renderExcelGeoDetector,
  };
})(window);
