/**
 * 桌面科研 IDE 与统计软件模拟器：
 * 1. MATLAB R2024 IDE - kmeans.m（Editor + Command Window + Figure 1 + Workspace）
 * 2. MATLAB R2024 IDE - DBSCAN.m（Editor + Command Window + Figure 1 + Workspace）
 * 3. IBM SPSS Statistics - examp6.3.3.sav（数据视图 Data View + 输出查看器 Output Viewer）
 * 4. RStudio IDE - spatial_regression_models.R（Source + Console + Environment + Plots）
 * 5. RStudio IDE - geodetector R 包（Source + Console + Environment + Plots）
 */
(function (global) {
  const COLORS = ["#2563eb", "#0d9488", "#ea580c", "#7c3aed", "#db2777", "#ca8a04"];

  /* ==================== 1. MATLAB R2024 · kmeans.m ==================== */
  function renderMatlabKmeans(container) {
    const codeSnippet = `function [IDX, Center] = kmeans(X, k)
% KMEANS++ 空间点聚类（来自案例库 kmeans.m）
X = X';
Center = X(:, 1+round(rand*(size(X,2)-1)));
for i = 2:k
    D = cumsum(sqrt(dot(X - Center(:,IDX), X - Center(:,IDX))));
    Center(:,i) = X(:, find(rand < D/D(end), 1));
    [~, IDX] = max(bsxfun(@minus, 2*real(Center'*X), dot(Center,Center).'));
end
while any(IDX ~= L1)
    L1 = IDX;
    for i = 1:k, Center(:,i) = mean(X(:, IDX==i), 2); end
    [~, IDX] = max(bsxfun(@minus, 2*real(Center'*X), dot(Center,Center).'));
end`;

    container.innerHTML = `
      <div class="sim-window">
        <div class="sim-menubar theme-matlab">
          <div class="sim-menus">
            <strong>MATLAB R2024a — kmeans.m</strong>
            <span class="sim-menu-item">HOME</span><span class="sim-menu-item">PLOTS</span><span class="sim-menu-item">EDITOR</span>
          </div>
          <span>当前目录：案例库\聚类分析实验操作</span>
        </div>
        <div class="sim-toolbar">
          <button type="button" class="sim-tool-btn run-btn" id="mkRun">▶ Run 运行脚本</button>
          <button type="button" class="sim-tool-btn" id="mkStep">单步迭代 (Step)</button>
          <span class="sim-tool-sep"></span>
          <label>簇数 K：<strong id="mkKVal">3</strong> <input type="range" id="mkK" min="2" max="6" value="3" style="width:90px" /></label>
          <label><input type="checkbox" id="mkVor" checked /> Voronoi 划分域</label>
          <button type="button" class="sim-tool-btn" id="mkReseed">重新生成样本 X</button>
        </div>
        <div class="sim-ide-grid">
          <div class="sim-ide-pane">
            <div class="sim-pane-head">Editor — kmeans.m</div>
            <pre class="sim-code-area">${codeSnippet.replace(/</g, "&lt;")}</pre>
          </div>
          <div class="sim-ide-pane">
            <div class="sim-pane-head">Figure 1 — 空间聚类结果（点击画布添加样本点）</div>
            <div class="sim-canvas-stage" style="padding:6px;">
              <canvas id="mkFig" width="520" height="270"></canvas>
            </div>
          </div>
          <div class="sim-ide-pane">
            <div class="sim-pane-head">Command Window</div>
            <pre class="sim-console" id="mkConsole"></pre>
          </div>
          <div class="sim-ide-pane">
            <div class="sim-pane-head">Workspace（工作区变量）</div>
            <div style="overflow:auto;padding:8px;" id="mkWs"></div>
          </div>
        </div>
      </div>`;

    const canvas = container.querySelector("#mkFig");
    const ctx = canvas.getContext("2d");
    let pts = [], cents = [], iters = 0;

    function seed() {
      pts = [];
      [[130, 85], [380, 80], [260, 200]].forEach(([cx, cy]) => {
        for (let i = 0; i < 20; i++) {
          const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 52;
          pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, c: 0 });
        }
      });
    }
    function initC(k) {
      cents = []; iters = 0;
      cents.push({ x: pts[0].x, y: pts[0].y });
      while (cents.length < k) {
        const d2 = pts.map((p) => Math.min(...cents.map((c) => (p.x - c.x) ** 2 + (p.y - c.y) ** 2)));
        const s = d2.reduce((a, b) => a + b, 0) || 1;
        let r = Math.random() * s, pick = pts[0];
        for (let i = 0; i < pts.length; i++) { r -= d2[i]; if (r <= 0) { pick = pts[i]; break; } }
        cents.push({ x: pick.x, y: pick.y });
      }
      assign();
    }
    function assign() {
      pts.forEach((p) => {
        let b = 0, bd = Infinity;
        cents.forEach((c, i) => { const d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2; if (d < bd) { bd = d; b = i; } });
        p.c = b;
      });
    }
    function step() {
      let moved = false;
      cents.forEach((c, i) => {
        const g = pts.filter((p) => p.c === i);
        if (g.length) {
          const nx = g.reduce((s, p) => s + p.x, 0) / g.length, ny = g.reduce((s, p) => s + p.y, 0) / g.length;
          if (Math.hypot(nx - c.x, ny - c.y) > 0.4) moved = true;
          c.x = nx; c.y = ny;
        }
      });
      assign(); iters++;
      return moved;
    }
    function draw(logMsg) {
      ctx.clearRect(0, 0, 520, 270);
      if (container.querySelector("#mkVor").checked) {
        for (let x = 0; x < 520; x += 8) for (let y = 0; y < 270; y += 8) {
          let b = 0, bd = Infinity;
          cents.forEach((c, i) => { const d = (x + 4 - c.x) ** 2 + (y + 4 - c.y) ** 2; if (d < bd) { bd = d; b = i; } });
          ctx.fillStyle = COLORS[b % COLORS.length] + "16"; ctx.fillRect(x, y, 8, 8);
        }
      }
      pts.forEach((p) => {
        ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = COLORS[p.c % COLORS.length]; ctx.fill();
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.2; ctx.stroke();
      });
      cents.forEach((c, i) => {
        ctx.beginPath(); ctx.arc(c.x, c.y, 8, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill();
        ctx.strokeStyle = COLORS[i % COLORS.length]; ctx.lineWidth = 2.6; ctx.stroke();
      });
      const sse = pts.reduce((s, p) => s + ((p.x - cents[p.c].x) ** 2 + (p.y - cents[p.c].y) ** 2) / 100, 0);
      const k = cents.length;
      if (logMsg) {
        const con = container.querySelector("#mkConsole");
        con.textContent += `${logMsg}\n  Converged at iter=${iters}, K=${k}, SSE=${sse.toFixed(2)}\n`;
        con.scrollTop = con.scrollHeight;
      }
      container.querySelector("#mkWs").innerHTML = `<table class="lab-table">
        <thead><tr><th>Name</th><th>Value / Size</th><th>Class</th></tr></thead>
        <tbody>
          <tr><td><strong>X</strong></td><td>${pts.length}×2</td><td>double</td></tr>
          <tr><td><strong>k</strong></td><td>${k}</td><td>double</td></tr>
          <tr><td><strong>IDX</strong></td><td>1×${pts.length}</td><td>double</td></tr>
          <tr><td><strong>Center</strong></td><td>2×${k}</td><td>double</td></tr>
          <tr><td><strong>SSE</strong></td><td>${sse.toFixed(2)}</td><td>double</td></tr>
        </tbody>
      </table>`;
    }

    canvas.addEventListener("click", (e) => {
      const r = canvas.getBoundingClientRect();
      pts.push({ x: ((e.clientX - r.left) / r.width) * 520, y: ((e.clientY - r.top) / r.height) * 270, c: 0 });
      assign(); draw();
    });
    container.querySelector("#mkRun").addEventListener("click", () => {
      const k = Number(container.querySelector("#mkK").value);
      initC(k); for (let i = 0; i < 20; i++) if (!step()) break;
      draw(`>> [IDX, Center] = kmeans(X, ${k});`);
    });
    container.querySelector("#mkStep").addEventListener("click", () => { step(); draw(`>> % Step iteration ${iters}`); });
    container.querySelector("#mkK").addEventListener("input", (e) => { container.querySelector("#mkKVal").textContent = e.target.value; });
    container.querySelector("#mkVor").addEventListener("change", () => draw());
    container.querySelector("#mkReseed").addEventListener("click", () => {
      seed(); const k = Number(container.querySelector("#mkK").value);
      initC(k); for (let i = 0; i < 20; i++) if (!step()) break;
      draw(`>> X = generate_spatial_points(); [IDX, Center] = kmeans(X, ${k});`);
    });

    seed(); initC(3); for (let i = 0; i < 20; i++) if (!step()) break;
    draw(">> load('聚类分析数据.xlsx'); [IDX, Center] = kmeans(X, 3);");
  }

  /* ==================== 2. MATLAB R2024 · DBSCAN.m ==================== */
  function renderMatlabDbscan(container) {
    const codeSnippet = `function [IDX, isnoise] = DBSCAN(X, epsilon, MinPts)
% 基于密度的空间聚类算法（来自案例库 DBSCAN.m）
C = 0; n = size(X, 1); IDX = zeros(n, 1);
D = pdist2(X, X);
visited = false(n, 1); isnoise = false(n, 1);
for i = 1:n
    if ~visited(i)
        visited(i) = true;
        Neighbors = find(D(i,:) <= epsilon);
        if numel(Neighbors) < MinPts, isnoise(i) = true;
        else, C = C + 1; ExpandCluster(i, Neighbors, C); end
    end
end`;

    container.innerHTML = `
      <div class="sim-window">
        <div class="sim-menubar theme-matlab">
          <div class="sim-menus">
            <strong>MATLAB R2024a — DBSCAN.m</strong>
            <span class="sim-menu-item">HOME</span><span class="sim-menu-item">PLOTS</span><span class="sim-menu-item">EDITOR</span>
          </div>
          <span>当前目录：案例库\聚类分析实验操作</span>
        </div>
        <div class="sim-toolbar">
          <button type="button" class="sim-tool-btn run-btn" id="mdRun">▶ Run 运行 DBSCAN</button>
          <span class="sim-tool-sep"></span>
          <label>数据集：<select id="mdData" class="lab-select"><option value="moons">双月牙非球形点集</option><option value="rings">同心圆环点集</option></select></label>
          <label>ε：<strong id="mdEpsVal">36</strong> <input type="range" id="mdEps" min="16" max="75" value="36" style="width:85px" /></label>
          <label>MinPts：<strong id="mdMinVal">4</strong> <input type="range" id="mdMin" min="2" max="9" value="4" style="width:75px" /></label>
          <label><input type="checkbox" id="mdCir" /> 邻域圆</label>
        </div>
        <div class="sim-ide-grid">
          <div class="sim-ide-pane">
            <div class="sim-pane-head">Editor — DBSCAN.m</div>
            <pre class="sim-code-area">${codeSnippet.replace(/</g, "&lt;")}</pre>
          </div>
          <div class="sim-ide-pane">
            <div class="sim-pane-head">Figure 1 — 核心点 / 边界点 / 噪声点（×）</div>
            <div class="sim-canvas-stage" style="padding:6px;"><canvas id="mdFig" width="520" height="270"></canvas></div>
          </div>
          <div class="sim-ide-pane">
            <div class="sim-pane-head">Command Window</div>
            <pre class="sim-console" id="mdConsole"></pre>
          </div>
          <div class="sim-ide-pane">
            <div class="sim-pane-head">Workspace（工作区变量）</div>
            <div style="overflow:auto;padding:8px;" id="mdWs"></div>
          </div>
        </div>
      </div>`;

    const canvas = container.querySelector("#mdFig");
    const ctx = canvas.getContext("2d");
    let pts = [];

    function seed(type) {
      pts = [];
      if (type === "moons") {
        for (let i = 0; i < 40; i++) {
          const a = (i / 39) * Math.PI;
          pts.push({ x: 195 + Math.cos(a) * 100 + (Math.random() - 0.5) * 14, y: 145 - Math.sin(a) * 82 + (Math.random() - 0.5) * 14, c: -1, role: "noise" });
          pts.push({ x: 305 - Math.cos(a) * 100 + (Math.random() - 0.5) * 14, y: 130 + Math.sin(a) * 82 + (Math.random() - 0.5) * 14, c: -1, role: "noise" });
        }
      } else {
        for (let i = 0; i < 48; i++) {
          const a = (i / 48) * Math.PI * 2;
          pts.push({ x: 260 + Math.cos(a) * 108 + (Math.random() - 0.5) * 12, y: 135 + Math.sin(a) * 95 + (Math.random() - 0.5) * 12, c: -1, role: "noise" });
        }
        for (let i = 0; i < 24; i++) {
          const a = Math.random() * Math.PI * 2, r = Math.random() * 36;
          pts.push({ x: 260 + Math.cos(a) * r, y: 135 + Math.sin(a) * r, c: -1, role: "noise" });
        }
      }
      [[48, 42], [472, 48], [52, 232], [468, 226]].forEach(([x, y]) => pts.push({ x, y, c: -1, role: "noise" }));
    }

    function run(log) {
      const eps = Number(container.querySelector("#mdEps").value), minP = Number(container.querySelector("#mdMin").value);
      const nbs = pts.map((p) => pts.map((q, j) => ((p.x - q.x) ** 2 + (p.y - q.y) ** 2 <= eps * eps ? j : -1)).filter((j) => j >= 0));
      const core = nbs.map((l) => l.length >= minP), vis = Array(pts.length).fill(false);
      pts.forEach((p) => { p.c = -1; p.role = "noise"; });
      let cid = 0;
      for (let i = 0; i < pts.length; i++) {
        if (vis[i] || !core[i]) continue;
        const q = [i]; vis[i] = true;
        while (q.length) {
          const cur = q.shift(); pts[cur].c = cid; pts[cur].role = core[cur] ? "core" : "border";
          if (core[cur]) nbs[cur].forEach((nb) => { if (!vis[nb]) { vis[nb] = true; q.push(nb); } else if (pts[nb].c === -1) { pts[nb].c = cid; pts[nb].role = core[nb] ? "core" : "border"; } });
        }
        cid++;
      }
      ctx.clearRect(0, 0, 520, 270);
      if (container.querySelector("#mdCir").checked) {
        pts.forEach((p) => {
          if (p.role === "core") { ctx.beginPath(); ctx.arc(p.x, p.y, eps, 0, Math.PI * 2); ctx.fillStyle = COLORS[p.c % COLORS.length] + "0d"; ctx.fill(); }
        });
      }
      pts.forEach((p) => {
        if (p.role === "noise") {
          ctx.strokeStyle = "#64748b"; ctx.lineWidth = 1.8; ctx.beginPath();
          ctx.moveTo(p.x - 4, p.y - 4); ctx.lineTo(p.x + 4, p.y + 4); ctx.moveTo(p.x + 4, p.y - 4); ctx.lineTo(p.x - 4, p.y + 4); ctx.stroke();
        } else {
          ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = p.role === "core" ? COLORS[p.c % COLORS.length] : "#fff"; ctx.fill();
          ctx.strokeStyle = p.role === "core" ? "#fff" : COLORS[p.c % COLORS.length]; ctx.lineWidth = p.role === "core" ? 1.2 : 2.2; ctx.stroke();
        }
      });
      const noiseN = pts.filter((p) => p.role === "noise").length;
      if (log) {
        const con = container.querySelector("#mdConsole");
        con.textContent += `>> [IDX, isnoise] = DBSCAN(X, ${eps}, ${minP});\n  Clusters found: ${cid}, Noise points: ${noiseN}\n`;
        con.scrollTop = con.scrollHeight;
      }
      container.querySelector("#mdWs").innerHTML = `<table class="lab-table">
        <thead><tr><th>Name</th><th>Value</th></tr></thead>
        <tbody><tr><td>X</td><td>${pts.length}×2 double</td></tr><tr><td>epsilon</td><td>${eps}</td></tr><tr><td>MinPts</td><td>${minP}</td></tr><tr><td>Clusters (C)</td><td>${cid}</td></tr><tr><td>sum(isnoise)</td><td>${noiseN}</td></tr></tbody>
      </table>`;
    }

    canvas.addEventListener("click", (e) => {
      const r = canvas.getBoundingClientRect();
      pts.push({ x: ((e.clientX - r.left) / r.width) * 520, y: ((e.clientY - r.top) / r.height) * 270, c: -1, role: "noise" });
      run(false);
    });
    container.querySelector("#mdRun").addEventListener("click", () => run(true));
    container.querySelector("#mdData").addEventListener("change", (e) => { seed(e.target.value); run(true); });
    ["mdEps", "mdMin"].forEach((id) => container.querySelector("#" + id).addEventListener("input", (e) => { container.querySelector("#" + id + "Val").textContent = e.target.value; run(false); }));
    container.querySelector("#mdCir").addEventListener("change", () => run(false));

    seed("moons"); run(true);
  }

  /* ==================== 3. IBM SPSS Statistics · examp6.3.3.sav 聚类分析 ==================== */
  function renderSpssCluster(container) {
    const baseData = [
      { id: "城市01", gdp: 92, pop: 88, green: 42 }, { id: "城市02", gdp: 86, pop: 84, green: 45 },
      { id: "城市03", gdp: 95, pop: 91, green: 39 }, { id: "城市04", gdp: 58, pop: 62, green: 55 },
      { id: "城市05", gdp: 64, pop: 58, green: 52 }, { id: "城市06", gdp: 55, pop: 65, green: 58 },
      { id: "城市07", gdp: 61, pop: 60, green: 50 }, { id: "城市08", gdp: 28, pop: 32, green: 74 },
      { id: "城市09", gdp: 24, pop: 29, green: 78 }, { id: "城市10", gdp: 31, pop: 35, green: 71 },
      { id: "城市11", gdp: 26, pop: 28, green: 80 }, { id: "城市12", gdp: 89, pop: 82, green: 44 },
    ];
    let rows = JSON.parse(JSON.stringify(baseData));
    let view = "data";

    container.innerHTML = `
      <div class="sim-window">
        <div class="sim-menubar theme-spss">
          <div class="sim-menus">
            <strong>IBM SPSS Statistics — examp6.3.3.sav</strong>
            <span class="sim-menu-item">文件(F)</span><span class="sim-menu-item">数据(D)</span>
            <span class="sim-menu-item" id="spssAnalyzeMenu">分析(A) ▾</span><span class="sim-menu-item">图形(G)</span>
          </div>
          <span>数据编辑器 / 输出查看器</span>
        </div>
        <div class="sim-toolbar">
          <button type="button" class="sim-tool-btn run-btn" id="spssRunBtn">▶ 分析 → 分类 → K-均值聚类</button>
          <span class="sim-tool-sep"></span>
          <label>聚类数 K：<select id="spssK" class="lab-select"><option value="2">2 类</option><option value="3" selected>3 类</option><option value="4">4 类</option></select></label>
          <button type="button" class="sim-tool-btn active" data-spss-view="data">数据视图 (Data View)</button>
          <button type="button" class="sim-tool-btn" data-spss-view="output">输出查看器 (Output Viewer)</button>
        </div>
        <div class="excel-grid-wrap" id="spssBody"></div>
        <div class="sim-statusbar">
          <span>IBM SPSS Statistics 处理器已就绪</span>
          <span>个案数：12 ｜ 变量数：3（GDP、人口密度、绿化率）</span>
        </div>
      </div>`;

    function runCluster(k) {
      const vecs = rows.map((r) => [r.gdp, r.pop, r.green]);
      const cents = Array.from({ length: k }, (_, i) => [...vecs[Math.floor((i * vecs.length) / k)]]);
      const assign = Array(vecs.length).fill(0);
      for (let it = 0; it < 20; it++) {
        vecs.forEach((v, idx) => {
          let b = 0, bd = Infinity;
          cents.forEach((c, ci) => { const d = (v[0] - c[0]) ** 2 + (v[1] - c[1]) ** 2 + (v[2] - c[2]) ** 2; if (d < bd) { bd = d; b = ci; } });
          assign[idx] = b;
        });
        cents.forEach((c, ci) => {
          const g = vecs.filter((_, idx) => assign[idx] === ci);
          if (g.length) for (let d = 0; d < 3; d++) c[d] = g.reduce((s, v) => s + v[d], 0) / g.length;
        });
      }
      return { cents, assign };
    }

    function render() {
      const body = container.querySelector("#spssBody");
      container.querySelectorAll("[data-spss-view]").forEach((b) => b.classList.toggle("active", b.dataset.spssView === view));
      if (view === "data") {
        body.innerHTML = `<table class="excel-table">
          <thead><tr><th></th><th>样本名称 (String)</th><th>经济指数 GDP (Numeric)</th><th>人口密度 Pop (Numeric)</th><th>生态绿化率 Green (Numeric)</th></tr></thead>
          <tbody>${rows.map((r, i) => `<tr><td class="excel-row-num">${i + 1}</td><td><strong>${r.id}</strong></td><td><input type="number" class="lab-num-input" data-i="${i}" data-f="gdp" value="${r.gdp}" /></td><td><input type="number" class="lab-num-input" data-i="${i}" data-f="pop" value="${r.pop}" /></td><td><input type="number" class="lab-num-input" data-i="${i}" data-f="green" value="${r.green}" /></td></tr>`).join("")}</tbody>
        </table>`;
        body.querySelectorAll("input.lab-num-input").forEach((inp) => {
          inp.addEventListener("change", (e) => { rows[Number(e.target.dataset.i)][e.target.dataset.f] = parseFloat(e.target.value) || 0; });
        });
      } else {
        const k = Number(container.querySelector("#spssK").value);
        const { cents, assign } = runCluster(k);
        const counts = Array.from({ length: k }, (_, ci) => assign.filter((a) => a === ci).length);
        body.innerHTML = `<div style="padding:18px 24px;display:flex;flex-direction:column;gap:18px;">
          <div style="font-weight:700;color:#1e3a8a;font-size:15px;">快速聚类分析（Quick Cluster Output）</div>
          <div>
            <div style="font-weight:600;margin-bottom:6px;">表 1：最终聚类中心（Final Cluster Centers）</div>
            <table class="excel-table">
              <thead><tr><th>指标变量</th>${cents.map((_, ci) => `<th>聚类 ${ci + 1}</th>`).join("")}</tr></thead>
              <tbody>
                <tr><th>经济指数 GDP</th>${cents.map((c) => `<td>${c[0].toFixed(2)}</td>`).join("")}</tr>
                <tr><th>人口密度 Pop</th>${cents.map((c) => `<td>${c[1].toFixed(2)}</td>`).join("")}</tr>
                <tr><th>生态绿化率 Green</th>${cents.map((c) => `<td>${c[2].toFixed(2)}</td>`).join("")}</tr>
              </tbody>
            </table>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1.6fr;gap:16px;">
            <div>
              <div style="font-weight:600;margin-bottom:6px;">表 2：每个聚类中的个案数</div>
              <table class="excel-table">
                <thead><tr><th>聚类编号</th><th>个案数</th><th>占比</th></tr></thead>
                <tbody>${counts.map((cnt, ci) => `<tr><td>聚类 ${ci + 1}</td><td><strong>${cnt}</strong></td><td>${((cnt / rows.length) * 100).toFixed(1)}%</td></tr>`).join("")}</tbody>
              </table>
            </div>
            <div>
              <div style="font-weight:600;margin-bottom:6px;">表 3：个案聚类成员归属（Cluster Membership）</div>
              <table class="excel-table">
                <thead><tr><th>个案</th><th>GDP</th><th>Pop</th><th>Green</th><th>所属聚类</th></tr></thead>
                <tbody>${rows.map((r, i) => `<tr><td>${r.id}</td><td>${r.gdp}</td><td>${r.pop}</td><td>${r.green}</td><td class="cell-best">聚类 ${assign[i] + 1}</td></tr>`).join("")}</tbody>
              </table>
            </div>
          </div>
        </div>`;
      }
    }

    container.querySelector("#spssRunBtn").addEventListener("click", () => { view = "output"; render(); });
    container.querySelector("#spssAnalyzeMenu").addEventListener("click", () => { view = "output"; render(); });
    container.querySelector("#spssK").addEventListener("change", () => { if (view === "output") render(); });
    container.querySelectorAll("[data-spss-view]").forEach((b) => b.addEventListener("click", () => { view = b.dataset.spssView; render(); }));
    render();
  }

  /* ==================== 4. RStudio IDE · spatial_regression_models.R ==================== */
  function renderRStudioRegression(container) {
    const rCode = `# 使用 R 进行空间回归建模（来自案例库 spatial_regression_models.R）
library(sp); library(spdep); library(spatialreg)
data(meuse)
coordinates(meuse) <- ~x+y
nb <- knn2nb(knearneigh(coordinates(meuse), k = 4))
lw <- nb2listw(nb, style = "W")

# 1. 多元线性回归 (OLS)
model_ols <- lm(cadmium ~ dist + elev + om, data = meuse)
# 2. 空间误差模型 (SEM)
model_sem <- errorsarlm(cadmium ~ dist + elev + om, data = meuse, listw = lw)
# 3. 空间滞后模型 (SAR)
model_sar <- lagsarlm(cadmium ~ dist + elev + om, data = meuse, listw = lw)
# 4. 空间杜宾模型 (SDM)
model_sdm <- lagsarlm(cadmium ~ dist + elev + om, data = meuse, listw = lw, type = "mixed")`;

    const models = {
      ols: { name: "OLS (lm)", aic: 724.6, r2: 0.562, param: "无空间项", coefs: [["(Intercept)", "5.842", "0.612", "9.55 ***"], ["dist", "-6.124", "0.745", "-8.22 ***"], ["elev", "-0.421", "0.098", "-4.30 ***"], ["om", "0.386", "0.064", "6.03 ***"]] },
      sem: { name: "SEM (errorsarlm)", aic: 691.3, r2: 0.674, param: "Lambda = 0.542 (p < 0.001)", coefs: [["(Intercept)", "5.118", "0.734", "6.97 ***"], ["dist", "-5.012", "0.812", "-6.17 ***"], ["elev", "-0.348", "0.104", "-3.35 ***"], ["om", "0.312", "0.059", "5.29 ***"]] },
      sar: { name: "SAR (lagsarlm)", aic: 695.8, r2: 0.659, param: "Rho = 0.418 (p < 0.001)", coefs: [["(Intercept)", "4.215", "0.680", "6.20 ***"], ["dist", "-4.680", "0.768", "-6.09 ***"], ["elev", "-0.315", "0.095", "-3.32 ***"], ["om", "0.294", "0.058", "5.07 ***"]] },
      sdm: { name: "SDM (mixed)", aic: 684.1, r2: 0.708, param: "Rho = 0.392 (p < 0.001)", coefs: [["(Intercept)", "4.690", "0.815", "5.75 ***"], ["dist", "-4.420", "0.840", "-5.26 ***"], ["elev", "-0.290", "0.112", "-2.59 **"], ["lag.dist", "-2.185", "0.945", "-2.31 *"]] },
    };

    container.innerHTML = `
      <div class="sim-window">
        <div class="sim-menubar theme-rstudio">
          <div class="sim-menus">
            <strong>RStudio — spatial_regression_models.R</strong>
            <span class="sim-menu-item">File</span><span class="sim-menu-item">Code</span><span class="sim-menu-item">Session</span><span class="sim-menu-item">Plots</span>
          </div>
          <span>R 4.3.2 ｜ meuse 土壤重金属数据集 (n=155)</span>
        </div>
        <div class="sim-toolbar">
          <label>选择运行模型：<select id="rsModel" class="lab-select">
            <option value="ols">OLS 多元线性回归</option><option value="sem">SEM 空间误差模型</option>
            <option value="sar">SAR 空间滞后模型</option><option value="sdm" selected>SDM 空间杜宾模型（最优 AIC）</option>
          </select></label>
          <button type="button" class="sim-tool-btn run-btn" id="rsRunBtn">▶ Run 执行选中模型</button>
          <button type="button" class="sim-tool-btn" id="rsClear">清空 Console</button>
        </div>
        <div class="sim-ide-grid">
          <div class="sim-ide-pane">
            <div class="sim-pane-head">Source — spatial_regression_models.R</div>
            <pre class="sim-code-area">${rCode.replace(/</g, "&lt;")}</pre>
          </div>
          <div class="sim-ide-pane">
            <div class="sim-pane-head">Environment（全局环境）</div>
            <div style="overflow:auto;padding:8px;">
              <table class="lab-table">
                <thead><tr><th>对象名</th><th>类型 / 规格</th></tr></thead>
                <tbody>
                  <tr><td><strong>meuse</strong></td><td>SpatialPointsDataFrame (155 obs, 12 vars)</td></tr>
                  <tr><td><strong>nb</strong></td><td>nb list (KNN, k = 4)</td></tr>
                  <tr><td><strong>lw</strong></td><td>listw (Row-standardized W)</td></tr>
                  <tr><td><strong>model_ols / sem / sar / sdm</strong></td><td>lm / Sarlm model objects</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div class="sim-ide-pane">
            <div class="sim-pane-head">Console — R 4.3.2</div>
            <pre class="sim-console" id="rsConsole"></pre>
          </div>
          <div class="sim-ide-pane">
            <div class="sim-pane-head">Plots — 四模型 AIC 与伪 R² 对比图（AIC 越低模型越优）</div>
            <div style="padding:12px 16px;overflow:auto;" id="rsPlots"></div>
          </div>
        </div>
      </div>`;

    function runModel(key) {
      const m = models[key];
      const con = container.querySelector("#rsConsole");
      const tableStr = m.coefs.map((r) => `${r[0].padEnd(13)} ${r[1].padStart(8)} ${r[2].padStart(9)} ${r[3].padStart(11)}`).join("\n");
      con.textContent += `> summary(model_${key})\nModel: ${m.name} | ${m.param}\nCoefficients:\nVariable      Estimate Std.Error   t/z value\n${tableStr}\nAIC: ${m.aic.toFixed(1)}   Pseudo R-squared: ${m.r2.toFixed(3)}\n------------------------------------------------\n`;
      con.scrollTop = con.scrollHeight;

      container.querySelector("#rsPlots").innerHTML = `
        <div class="lab-bars">
          ${Object.entries(models).map(([k, info], idx) => `
            <div class="bar-row">
              <div class="bar-label">
                <span>${k === key ? "▶ " : ""}${info.name} ${k === "sdm" ? "(最优)" : ""}</span>
                <strong>AIC = ${info.aic.toFixed(1)} ｜ R² = ${info.r2.toFixed(3)}</strong>
              </div>
              <div class="bar-track"><div class="bar-fill" style="width:${(info.r2 * 100).toFixed(1)}%;background:${k === key ? "#0d9488" : COLORS[idx]}"></div></div>
            </div>`).join("")}
        </div>
        <div class="lab-alert ok" style="margin-top:12px;">引入空间权重矩阵后（SEM / SAR / SDM），AIC 较传统 OLS 显著下降约 30–40，说明 meuse 土壤镉含量存在显著空间溢出效应。</div>`;
    }

    container.querySelector("#rsRunBtn").addEventListener("click", () => runModel(container.querySelector("#rsModel").value));
    container.querySelector("#rsClear").addEventListener("click", () => { container.querySelector("#rsConsole").textContent = ""; });
    runModel("sdm");
  }

  /* ==================== 5. RStudio IDE · geodetector R 包 ==================== */
  function renderRStudioGeoDetector(container) {
    const rCode = `# R 语言地理探测器编程实验（geodetector 扩展包）
library(geodetector)
library(readxl)
soil <- read_excel("测试数据土壤.xlsx")

# 1. 因子探测（计算 q 值与 p 值）
res_factor <- factor_detector("SOC", c("Geomorphology", "LandUse", "Rainfall"), soil)
print(res_factor)

# 2. 双因子交互作用探测
res_inter <- interaction_detector("SOC", c("Geomorphology", "LandUse", "Rainfall"), soil)
print(res_inter)`;

    container.innerHTML = `
      <div class="sim-window">
        <div class="sim-menubar theme-rstudio">
          <div class="sim-menus">
            <strong>RStudio — geodetector_soil.R</strong>
            <span class="sim-menu-item">File</span><span class="sim-menu-item">Code</span><span class="sim-menu-item">Plots</span>
          </div>
          <span>geodetector v1.0-3 ｜ 测试数据土壤.xlsx</span>
        </div>
        <div class="sim-toolbar">
          <button type="button" class="sim-tool-btn run-btn" id="rgdRunFactor">▶ Run factor_detector()</button>
          <button type="button" class="sim-tool-btn" id="rgdRunInter">▶ Run interaction_detector()</button>
        </div>
        <div class="sim-ide-grid">
          <div class="sim-ide-pane">
            <div class="sim-pane-head">Source — geodetector_soil.R</div>
            <pre class="sim-code-area">${rCode.replace(/</g, "&lt;")}</pre>
          </div>
          <div class="sim-ide-pane">
            <div class="sim-pane-head">Environment</div>
            <div style="padding:10px;">
              <table class="lab-table">
                <thead><tr><th>对象</th><th>描述</th></tr></thead>
                <tbody>
                  <tr><td><strong>soil</strong></td><td>tibble [18 × 4]（SOC, Geomorphology, LandUse, Rainfall）</td></tr>
                  <tr><td><strong>res_factor</strong></td><td>list of q-statistics & p-values</td></tr>
                  <tr><td><strong>res_inter</strong></td><td>3×3 interaction q-matrix</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div class="sim-ide-pane">
            <div class="sim-pane-head">Console</div>
            <pre class="sim-console" id="rgdConsole"></pre>
          </div>
          <div class="sim-ide-pane">
            <div class="sim-pane-head">Plots — 因子解释力 q 值排序</div>
            <div style="padding:14px 16px;" id="rgdPlot">
              <div class="lab-bars">
                <div class="bar-row"><div class="bar-label"><span>Geomorphology (地貌)</span><strong>q = 0.8742 (p &lt; 0.001)</strong></div><div class="bar-track"><div class="bar-fill" style="width:87.4%;background:#2563eb"></div></div></div>
                <div class="bar-row"><div class="bar-label"><span>LandUse (土地利用)</span><strong>q = 0.4126 (p = 0.018)</strong></div><div class="bar-track"><div class="bar-fill" style="width:41.3%;background:#0d9488"></div></div></div>
                <div class="bar-row"><div class="bar-label"><span>Rainfall (降水等级)</span><strong>q = 0.3518 (p = 0.036)</strong></div><div class="bar-track"><div class="bar-fill" style="width:35.2%;background:#ea580c"></div></div></div>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    const con = container.querySelector("#rgdConsole");
    const runFactor = () => {
      con.textContent += `> factor_detector("SOC", c("Geomorphology","LandUse","Rainfall"), soil)\n  Variable        q-statistic   p-value\n  Geomorphology        0.8742   0.00012 ***\n  LandUse              0.4126   0.01840 *\n  Rainfall             0.3518   0.03615 *\n\n`;
      con.scrollTop = con.scrollHeight;
    };
    const runInter = () => {
      con.textContent += `> interaction_detector("SOC", c("Geomorphology","LandUse","Rainfall"), soil)\n  Geomorphology ∩ LandUse  : q = 0.9415 (Enhance, bi-)\n  Geomorphology ∩ Rainfall : q = 0.9280 (Enhance, bi-)\n  LandUse ∩ Rainfall       : q = 0.8124 (Enhance, nonlinear)\n\n`;
      con.scrollTop = con.scrollHeight;
    };
    container.querySelector("#rgdRunFactor").addEventListener("click", runFactor);
    container.querySelector("#rgdRunInter").addEventListener("click", runInter);
    runFactor();
  }

  global.SimDesktopIDE = {
    "sim-matlab-kmeans": renderMatlabKmeans,
    "sim-matlab-dbscan": renderMatlabDbscan,
    "sim-spss-cluster": renderSpssCluster,
    "sim-rstudio-spatialreg": renderRStudioRegression,
    "sim-rstudio-geodetector": renderRStudioGeoDetector,
  };
})(window);
