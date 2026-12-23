/**
 * 地理空间建模专业交互实验室（上）：
 * 1. AHP 层次分析法专业决策工作台（多阶矩阵 + 3种求解对比 + 不一致定位 + 二级方案总排序）
 * 2. K-means++ 空间划分聚类（Voronoi 决策域 + 质心轨迹 + 单步迭代 + 轮廓系数 + 手肘法曲线）
 * 3. DBSCAN 密度聚类（月牙/同心圆预设 + 核心/边界/噪声三态 + ε 邻域圆 + k-距离拐点诊断图）
 * 4. Dijkstra 空间路网（10节点路网 + 路段封控/调权 + 逐步松弛 + 服务区等时圈 + 全节点路由表）
 * 5. Fisher / 马氏距离判别分类（真实鸢尾花子集 + 协方差置信椭圆 + 混淆矩阵 + OA & Kappa）
 */
(function (global) {
  const COLORS = ["#2563eb", "#0d9488", "#ea580c", "#7c3aed", "#db2777", "#ca8a04"];

  /* ==================== 1. AHP 专业决策工作台 ==================== */
  function renderAhpLab(container) {
    const RI = { 1: 0, 2: 0, 3: 0.58, 4: 0.9, 5: 1.12 };
    const SCALES = [
      { l: "1/9", v: 1 / 9 }, { l: "1/7", v: 1 / 7 }, { l: "1/5", v: 1 / 5 },
      { l: "1/3", v: 1 / 3 }, { l: "1/2", v: 1 / 2 }, { l: "1", v: 1 },
      { l: "2", v: 2 }, { l: "3", v: 3 }, { l: "5", v: 5 }, { l: "7", v: 7 }, { l: "9", v: 9 },
    ];
    const PRESETS = {
      rail: {
        name: "涉铁道路工程方案比选（4阶）",
        labels: ["行车安全性", "工程造价", "涉铁施工影响", "生态环保"],
        matrix: [
          [1, 3, 2, 5],
          [1 / 3, 1, 1 / 2, 3],
          [1 / 2, 2, 1, 4],
          [1 / 5, 1 / 3, 1 / 4, 1],
        ],
        alts: ["方案A（下穿框架桥）", "方案B（上跨立交桥）", "方案C（改线绕行）"],
        scores: [
          [88, 72, 76, 85],
          [82, 86, 80, 74],
          [91, 64, 92, 68],
        ],
      },
      lifeline: {
        name: "城市生命线风险评估（5阶）",
        labels: ["燃气管网", "供水管网", "排水防涝", "桥梁结构", "综合管廊"],
        matrix: [
          [1, 3, 4, 2, 5],
          [1 / 3, 1, 2, 1 / 2, 3],
          [1 / 4, 1 / 2, 1, 1 / 3, 2],
          [1 / 2, 2, 3, 1, 4],
          [1 / 5, 1 / 3, 1 / 2, 1 / 4, 1],
        ],
        alts: ["老旧片区A", "核心商圈B", "新建园区C"],
        scores: [
          [92, 85, 88, 76, 60],
          [78, 72, 75, 84, 70],
          [45, 50, 42, 48, 55],
        ],
      },
    };

    let current = JSON.parse(JSON.stringify(PRESETS.rail));

    container.innerHTML = `
      <div class="lab-shell">
        <div class="lab-controls">
          <label>课程场景预设：
            <select id="ahpPreset" class="lab-select">
              <option value="rail">${PRESETS.rail.name}</option>
              <option value="lifeline">${PRESETS.lifeline.name}</option>
            </select>
          </label>
          <button type="button" class="btn btn-ghost" id="ahpBreakBtn">注入不一致测试（观察诊断）</button>
          <button type="button" class="btn btn-ghost" id="ahpResetBtn">重置预设</button>
        </div>
        <div class="lab-formula">
          一致性指标 CI = (λmax − n) / (n − 1)　｜　一致性比率 CR = CI / RI &lt; 0.10 为通过检验
        </div>
        <div class="lab-workbench lab-workbench-wide">
          <div class="lab-col">
            <div class="lab-panel">
              <div class="lab-panel-title">准则层两两比较判断矩阵（可编辑指标名与上三角标度）</div>
              <div id="ahpMatrixWrap" style="overflow-x:auto;"></div>
              <div id="ahpDiagAlert"></div>
            </div>
            <div class="lab-panel">
              <div class="lab-panel-title">方案层综合评分与层次总排序（满分 100，可直接编辑）</div>
              <div id="ahpAltWrap" style="overflow-x:auto;"></div>
            </div>
          </div>
          <div class="lab-col">
            <div class="lab-panel">
              <div class="lab-panel-title">一致性检验核心指标</div>
              <div id="ahpMetrics" class="lab-metrics-grid"></div>
            </div>
            <div class="lab-panel">
              <div class="lab-panel-title">三种权重求解算法对比（方根法 / 和积法 / 幂法特征向量）</div>
              <div id="ahpCompareWrap" style="overflow-x:auto;"></div>
              <div id="ahpBars" class="lab-bars" style="margin-top:8px;"></div>
            </div>
          </div>
        </div>
      </div>`;

    function fmt(v) {
      if (Math.abs(v - Math.round(v)) < 1e-5) return String(Math.round(v));
      const inv = 1 / v;
      if (Math.abs(inv - Math.round(inv)) < 1e-4) return `1/${Math.round(inv)}`;
      return v.toFixed(2);
    }

    function solve() {
      const n = current.matrix.length;
      const M = current.matrix;

      // 1. 几何平均法（方根法）
      const geo = M.map((row) => Math.pow(row.reduce((a, b) => a * b, 1), 1 / n));
      const wGeo = geo.map((g) => g / geo.reduce((a, b) => a + b, 0));

      // 2. 算术平均法（和积法）
      const colSum = Array.from({ length: n }, (_, j) => M.reduce((s, row) => s + row[j], 0));
      const wSum = M.map((row) => row.reduce((s, v, j) => s + v / colSum[j], 0) / n);

      // 3. 幂法求主特征向量（精确特征根法）
      let wPow = Array(n).fill(1 / n);
      for (let it = 0; it < 40; it++) {
        const nxt = Array.from({ length: n }, (_, i) => M[i].reduce((s, v, j) => s + v * wPow[j], 0));
        const s = nxt.reduce((a, b) => a + b, 0);
        wPow = nxt.map((x) => x / s);
      }

      let lambdaMax = 0;
      for (let i = 0; i < n; i++) {
        const aw = M[i].reduce((s, v, j) => s + v * wPow[j], 0);
        lambdaMax += aw / wPow[i];
      }
      lambdaMax /= n;
      const ci = (lambdaMax - n) / (n - 1);
      const ri = RI[n] || 1.12;
      const cr = ci / ri;
      const pass = cr < 0.1;

      // 查找最大偏差判断对 (i < j)
      let worstPair = null;
      let maxDev = 0;
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const ideal = wPow[i] / wPow[j];
          const dev = Math.abs(Math.log(M[i][j] / ideal));
          if (dev > maxDev) { maxDev = dev; worstPair = [i, j, ideal]; }
        }
      }

      // 渲染矩阵
      const mWrap = container.querySelector("#ahpMatrixWrap");
      let mHtml = `<table class="lab-table"><thead><tr><th>准则</th>${current.labels.map((l, i) => `<th><input class="lab-text-input" data-label="${i}" value="${l}" /></th>`).join("")}</tr></thead><tbody>`;
      for (let i = 0; i < n; i++) {
        mHtml += `<tr><th>${current.labels[i]}</th>`;
        for (let j = 0; j < n; j++) {
          const isWorst = !pass && worstPair && worstPair[0] === i && worstPair[1] === j;
          if (i === j) mHtml += `<td class="cell-diag">1</td>`;
          else if (i < j) {
            const opts = SCALES.map((s) => `<option value="${s.v}" ${Math.abs(s.v - M[i][j]) < 1e-4 ? "selected" : ""}>${s.l}</option>`).join("");
            mHtml += `<td class="${isWorst ? "cell-highlight" : ""}"><select class="lab-select" data-i="${i}" data-j="${j}">${opts}</select></td>`;
          } else {
            mHtml += `<td class="cell-recip">${fmt(M[i][j])}</td>`;
          }
        }
        mHtml += `</tr>`;
      }
      mHtml += `</tbody></table>`;
      mWrap.innerHTML = mHtml;

      mWrap.querySelectorAll("select.lab-select").forEach((sel) => {
        sel.addEventListener("change", (e) => {
          const i = Number(e.target.dataset.i), j = Number(e.target.dataset.j), v = Number(e.target.value);
          current.matrix[i][j] = v;
          current.matrix[j][i] = 1 / v;
          solve();
        });
      });
      mWrap.querySelectorAll("input.lab-text-input").forEach((inp) => {
        inp.addEventListener("change", (e) => {
          current.labels[Number(e.target.dataset.label)] = e.target.value || `准则${Number(e.target.dataset.label) + 1}`;
          solve();
        });
      });

      const diagEl = container.querySelector("#ahpDiagAlert");
      if (pass) {
        diagEl.innerHTML = `<div class="lab-alert ok">一致性检验通过（CR = ${cr.toFixed(4)} &lt; 0.10），判断矩阵逻辑自洽，权重向量可直接用于决策排序。</div>`;
      } else if (worstPair) {
        const [wi, wj, ideal] = worstPair;
        diagEl.innerHTML = `<div class="lab-alert">一致性未通过（CR = ${cr.toFixed(4)} ≥ 0.10）！偏差最大项为高亮单元格「${current.labels[wi]} vs ${current.labels[wj]}」，建议向理论一致值 ≈ ${fmt(ideal)} 方向微调。</div>`;
      }

      container.querySelector("#ahpMetrics").innerHTML = `
        <div class="metric-box"><span>阶数 n / RI</span><strong>${n} 阶 / ${ri.toFixed(2)}</strong></div>
        <div class="metric-box"><span>最大特征值 λmax</span><strong>${lambdaMax.toFixed(4)}</strong></div>
        <div class="metric-box"><span>一致性指标 CI</span><strong>${ci.toFixed(4)}</strong></div>
        <div class="metric-box ${pass ? "metric-ok" : "metric-bad"}"><span>一致性比率 CR</span><strong>${cr.toFixed(4)}</strong></div>`;

      container.querySelector("#ahpCompareWrap").innerHTML = `
        <table class="lab-table">
          <thead><tr><th>准则</th><th>方根法</th><th>和积法</th><th>幂法特征向量</th></tr></thead>
          <tbody>
            ${current.labels.map((l, i) => `<tr><th>${l}</th><td>${(wGeo[i] * 100).toFixed(2)}%</td><td>${(wSum[i] * 100).toFixed(2)}%</td><td><strong>${(wPow[i] * 100).toFixed(2)}%</strong></td></tr>`).join("")}
          </tbody>
        </table>`;

      container.querySelector("#ahpBars").innerHTML = wPow
        .map((val, idx) => `<div class="bar-row"><div class="bar-label"><span>${current.labels[idx]}</span><strong>${(val * 100).toFixed(2)}%</strong></div><div class="bar-track"><div class="bar-fill" style="width:${(val * 100).toFixed(1)}%;background:${COLORS[idx % COLORS.length]}"></div></div></div>`)
        .join("");

      // 方案层综合得分
      const totals = current.scores.map((row) => row.reduce((s, sc, j) => s + sc * wPow[j], 0));
      const bestIdx = totals.indexOf(Math.max(...totals));
      const altWrap = container.querySelector("#ahpAltWrap");
      altWrap.innerHTML = `
        <table class="lab-table">
          <thead><tr><th>备选方案</th>${current.labels.map((l) => `<th>${l}</th>`).join("")}<th>加权总分</th></tr></thead>
          <tbody>
            ${current.alts.map((alt, r) => `
              <tr>
                <th>${alt}</th>
                ${current.scores[r].map((sc, c) => `<td><input type="number" min="0" max="100" class="lab-num-input" style="width:58px" data-r="${r}" data-c="${c}" value="${sc}" /></td>`).join("")}
                <td class="${r === bestIdx ? "cell-best" : ""}">${totals[r].toFixed(2)} ${r === bestIdx ? "★ 最优" : ""}</td>
              </tr>`).join("")}
          </tbody>
        </table>`;
      altWrap.querySelectorAll("input.lab-num-input").forEach((inp) => {
        inp.addEventListener("change", (e) => {
          current.scores[Number(e.target.dataset.r)][Number(e.target.dataset.c)] = parseFloat(e.target.value) || 0;
          solve();
        });
      });
    }

    container.querySelector("#ahpPreset").addEventListener("change", (e) => {
      current = JSON.parse(JSON.stringify(PRESETS[e.target.value]));
      solve();
    });
    container.querySelector("#ahpResetBtn").addEventListener("click", () => {
      current = JSON.parse(JSON.stringify(PRESETS[container.querySelector("#ahpPreset").value]));
      solve();
    });
    container.querySelector("#ahpBreakBtn").addEventListener("click", () => {
      current.matrix[0][1] = 7; current.matrix[1][0] = 1 / 7;
      current.matrix[1][2] = 7; current.matrix[2][1] = 1 / 7;
      current.matrix[0][2] = 1 / 5; current.matrix[2][0] = 5;
      solve();
    });
    solve();
  }

  /* ==================== 2. K-means++ 专业空间聚类实验室 ==================== */
  function renderKmeansLab(container) {
    container.innerHTML = `
      <div class="lab-shell">
        <div class="lab-workbench">
          <div class="lab-col">
            <div class="lab-panel">
              <div class="lab-panel-title">算法参数与空间分布预设</div>
              <div class="lab-field-grid">
                <label class="lab-field">空间点分布形态
                  <select id="kmPreset" class="lab-select">
                    <option value="tri">规则三中心聚集</option>
                    <option value="urban">城市多核心（4 簇 + 郊区点）</option>
                    <option value="strip">带状交通走廊分布</option>
                  </select>
                </label>
                <label class="lab-field">质心初始化策略
                  <select id="kmInit" class="lab-select">
                    <option value="pp">K-means++（距离加权采样）</option>
                    <option value="rand">随机初始化（对比局部最优）</option>
                  </select>
                </label>
                <label class="lab-field">
                  <span class="lab-field-row"><span>聚类簇数 K</span><strong id="kmKVal">3</strong></span>
                  <input type="range" id="kmK" min="2" max="6" value="3" />
                </label>
                <label class="lab-field-row" style="font-size:0.82rem;">
                  <span><input type="checkbox" id="kmVoronoi" checked /> 显示 Voronoi 空间划分决策域</span>
                </label>
              </div>
              <div class="lab-actions-row" style="flex-wrap:wrap;">
                <button type="button" class="btn btn-primary" id="kmInitBtn">重新初始化质心</button>
                <button type="button" class="btn btn-preview" id="kmStepBtn">单步迭代 (+1)</button>
                <button type="button" class="btn btn-ghost" id="kmRunBtn">一键收敛</button>
              </div>
            </div>

            <div class="lab-panel">
              <div class="lab-panel-title">聚类质量诊断与手肘法（Elbow Method）</div>
              <div id="kmMetrics" class="lab-metrics-grid"></div>
              <canvas id="kmElbowCanvas" width="320" height="170" style="width:100%;height:auto;border:1px solid var(--border-subtle);border-radius:6px;"></canvas>
            </div>
          </div>

          <div class="lab-col">
            <div class="lab-panel">
              <div class="lab-panel-title">二维空间聚类交互画布（左键点击画布可添加新空间采样点）</div>
              <div class="lab-canvas-wrap" style="border:none;padding:0;">
                <canvas id="kmCanvas" width="760" height="470"></canvas>
                <div id="kmStatus" class="lab-status-bar"></div>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    const canvas = container.querySelector("#kmCanvas");
    const ctx = canvas.getContext("2d");
    const elbowCanvas = container.querySelector("#kmElbowCanvas");
    const eCtx = elbowCanvas.getContext("2d");

    let points = [];
    let centroids = [];
    let trails = [];
    let iterCount = 0;

    function generatePoints(type) {
      points = [];
      const addBlob = (cx, cy, n, rx, ry) => {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.sqrt(Math.random());
          points.push({ x: cx + Math.cos(a) * r * rx, y: cy + Math.sin(a) * r * ry, c: 0 });
        }
      };
      if (type === "tri") {
        addBlob(190, 150, 26, 75, 70);
        addBlob(560, 145, 26, 75, 70);
        addBlob(380, 345, 28, 85, 65);
      } else if (type === "urban") {
        addBlob(160, 130, 24, 55, 55);
        addBlob(580, 120, 22, 60, 50);
        addBlob(220, 355, 22, 65, 55);
        addBlob(560, 340, 24, 60, 55);
        addBlob(380, 235, 14, 110, 90);
      } else {
        for (let i = 0; i < 40; i++) {
          const t = i / 40;
          points.push({ x: 100 + t * 560 + (Math.random() - 0.5) * 35, y: 140 + t * 140 + (Math.random() - 0.5) * 40, c: 0 });
        }
        addBlob(240, 360, 25, 70, 45);
        addBlob(560, 110, 25, 70, 45);
      }
    }

    function initCentroids(k, mode) {
      centroids = [];
      trails = [];
      iterCount = 0;
      if (!points.length) return;
      if (mode === "rand") {
        const used = new Set();
        while (centroids.length < Math.min(k, points.length)) {
          const idx = Math.floor(Math.random() * points.length);
          if (!used.has(idx)) { used.add(idx); centroids.push({ x: points[idx].x, y: points[idx].y }); }
        }
      } else {
        const first = points[Math.floor(Math.random() * points.length)];
        centroids.push({ x: first.x, y: first.y });
        while (centroids.length < Math.min(k, points.length)) {
          const d2 = points.map((p) => Math.min(...centroids.map((c) => (p.x - c.x) ** 2 + (p.y - c.y) ** 2)));
          const sum = d2.reduce((a, b) => a + b, 0) || 1;
          let r = Math.random() * sum;
          let picked = points[0];
          for (let i = 0; i < points.length; i++) { r -= d2[i]; if (r <= 0) { picked = points[i]; break; } }
          centroids.push({ x: picked.x, y: picked.y });
        }
      }
      trails = centroids.map((c) => [{ x: c.x, y: c.y }]);
      assignPoints();
    }

    function assignPoints() {
      for (const p of points) {
        let best = 0, bestD = Infinity;
        centroids.forEach((c, idx) => {
          const d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2;
          if (d < bestD) { bestD = d; best = idx; }
        });
        p.c = best;
      }
    }

    function stepOnce() {
      if (!centroids.length) return false;
      let moved = false;
      assignPoints();
      centroids.forEach((c, idx) => {
        const grp = points.filter((p) => p.c === idx);
        if (grp.length) {
          const nx = grp.reduce((s, p) => s + p.x, 0) / grp.length;
          const ny = grp.reduce((s, p) => s + p.y, 0) / grp.length;
          if (Math.hypot(nx - c.x, ny - c.y) > 0.5) moved = true;
          c.x = nx; c.y = ny;
          trails[idx].push({ x: nx, y: ny });
        }
      });
      assignPoints();
      iterCount++;
      return moved;
    }

    function calcMetrics() {
      const sse = points.reduce((s, p) => {
        const c = centroids[p.c];
        return c ? s + ((p.x - c.x) ** 2 + (p.y - c.y) ** 2) / 100 : s;
      }, 0);
      // 平均轮廓系数 Silhouette Score
      let silSum = 0;
      const k = centroids.length;
      if (k > 1 && points.length > k) {
        for (let i = 0; i < points.length; i++) {
          const pi = points[i];
          let sameD = 0, sameCnt = 0;
          const otherSums = Array(k).fill(0), otherCnts = Array(k).fill(0);
          for (let j = 0; j < points.length; j++) {
            if (i === j) continue;
            const d = Math.hypot(pi.x - points[j].x, pi.y - points[j].y);
            if (points[j].c === pi.c) { sameD += d; sameCnt++; }
            else { otherSums[points[j].c] += d; otherCnts[points[j].c]++; }
          }
          const a = sameCnt ? sameD / sameCnt : 0;
          let b = Infinity;
          for (let c = 0; c < k; c++) {
            if (c !== pi.c && otherCnts[c] > 0) b = Math.min(b, otherSums[c] / otherCnts[c]);
          }
          if (b < Infinity && Math.max(a, b) > 0) silSum += (b - a) / Math.max(a, b);
        }
      }
      return { sse, sil: points.length ? silSum / points.length : 0 };
    }

    function drawElbow() {
      const ks = [2, 3, 4, 5, 6];
      const sses = ks.map((k) => {
        const tmpC = [];
        const step = Math.max(1, Math.floor(points.length / k));
        for (let i = 0; i < k; i++) tmpC.push({ x: points[(i * step) % points.length].x, y: points[(i * step) % points.length].y });
        const tmpAssign = new Array(points.length).fill(0);
        for (let it = 0; it < 12; it++) {
          points.forEach((p, idx) => {
            let b = 0, bd = Infinity;
            tmpC.forEach((c, ci) => { const d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2; if (d < bd) { bd = d; b = ci; } });
            tmpAssign[idx] = b;
          });
          tmpC.forEach((c, ci) => {
            let sx = 0, sy = 0, cnt = 0;
            points.forEach((p, idx) => { if (tmpAssign[idx] === ci) { sx += p.x; sy += p.y; cnt++; } });
            if (cnt) { c.x = sx / cnt; c.y = sy / cnt; }
          });
        }
        return points.reduce((s, p, idx) => s + ((p.x - tmpC[tmpAssign[idx]].x) ** 2 + (p.y - tmpC[tmpAssign[idx]].y) ** 2) / 100, 0);
      });

      eCtx.clearRect(0, 0, elbowCanvas.width, elbowCanvas.height);
      const pad = { l: 38, r: 16, t: 18, b: 26 };
      const w = elbowCanvas.width - pad.l - pad.r;
      const h = elbowCanvas.height - pad.t - pad.b;
      const maxSse = Math.max(...sses, 1);
      const curK = Number(container.querySelector("#kmK").value);

      eCtx.strokeStyle = "#e2e8f0";
      eCtx.beginPath(); eCtx.moveTo(pad.l, pad.t); eCtx.lineTo(pad.l, pad.t + h); eCtx.lineTo(pad.l + w, pad.t + h); eCtx.stroke();
      eCtx.beginPath();
      sses.forEach((v, i) => {
        const x = pad.l + (w * i) / (ks.length - 1);
        const y = pad.t + h * (1 - v / maxSse);
        if (i === 0) eCtx.moveTo(x, y); else eCtx.lineTo(x, y);
      });
      eCtx.strokeStyle = "#0f766e";
      eCtx.lineWidth = 2;
      eCtx.stroke();

      sses.forEach((v, i) => {
        const x = pad.l + (w * i) / (ks.length - 1);
        const y = pad.t + h * (1 - v / maxSse);
        eCtx.beginPath(); eCtx.arc(x, y, ks[i] === curK ? 5.5 : 3.5, 0, Math.PI * 2);
        eCtx.fillStyle = ks[i] === curK ? "#e11d48" : "#0f766e";
        eCtx.fill();
        eCtx.fillStyle = "#64748b";
        eCtx.font = "11px sans-serif";
        eCtx.textAlign = "center";
        eCtx.fillText(`K=${ks[i]}`, x, pad.t + h + 16);
      });
      eCtx.fillStyle = "#475569";
      eCtx.textAlign = "left";
      eCtx.fillText("手肘法 SSE 曲线", pad.l + 4, 13);
    }

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const showVoronoi = container.querySelector("#kmVoronoi").checked;

      if (showVoronoi && centroids.length) {
        const step = 10;
        for (let x = 0; x < canvas.width; x += step) {
          for (let y = 0; y < canvas.height; y += step) {
            let b = 0, bd = Infinity;
            centroids.forEach((c, idx) => {
              const d = (x + 5 - c.x) ** 2 + (y + 5 - c.y) ** 2;
              if (d < bd) { bd = d; b = idx; }
            });
            ctx.fillStyle = COLORS[b % COLORS.length] + "16";
            ctx.fillRect(x, y, step, step);
          }
        }
      }

      // 质心移动轨迹
      trails.forEach((tr, idx) => {
        if (tr.length < 2) return;
        ctx.beginPath();
        tr.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.strokeStyle = COLORS[idx % COLORS.length];
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);
      });

      for (const p of points) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = COLORS[p.c % COLORS.length];
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      centroids.forEach((c, idx) => {
        ctx.beginPath();
        ctx.arc(c.x, c.y, 10, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = COLORS[idx % COLORS.length];
        ctx.stroke();
      });

      const { sse, sil } = calcMetrics();
      container.querySelector("#kmMetrics").innerHTML = `
        <div class="metric-box"><span>当前迭代轮次</span><strong>第 ${iterCount} 轮</strong></div>
        <div class="metric-box"><span>误差平方和 SSE</span><strong>${sse.toFixed(1)}</strong></div>
        <div class="metric-box ${sil > 0.5 ? "metric-ok" : ""}"><span>平均轮廓系数</span><strong>${sil.toFixed(3)}</strong></div>`;
      container.querySelector("#kmStatus").textContent =
        `样本总数：${points.length} 个 ｜ 簇数 K = ${centroids.length} ｜ 虚线表示质心在迭代过程中的迁移轨迹`;
    }

    function resetAll(runToEnd) {
      initCentroids(Number(container.querySelector("#kmK").value), container.querySelector("#kmInit").value);
      if (runToEnd) { for (let i = 0; i < 20; i++) if (!stepOnce()) break; }
      draw();
      drawElbow();
    }

    canvas.addEventListener("click", (e) => {
      const rect = canvas.getBoundingClientRect();
      points.push({
        x: ((e.clientX - rect.left) / rect.width) * canvas.width,
        y: ((e.clientY - rect.top) / rect.height) * canvas.height,
        c: 0,
      });
      assignPoints();
      draw();
      drawElbow();
    });
    container.querySelector("#kmPreset").addEventListener("change", (e) => { generatePoints(e.target.value); resetAll(true); });
    container.querySelector("#kmInit").addEventListener("change", () => resetAll(false));
    container.querySelector("#kmK").addEventListener("input", (e) => { container.querySelector("#kmKVal").textContent = e.target.value; resetAll(true); });
    container.querySelector("#kmVoronoi").addEventListener("change", draw);
    container.querySelector("#kmInitBtn").addEventListener("click", () => resetAll(false));
    container.querySelector("#kmStepBtn").addEventListener("click", () => { stepOnce(); draw(); });
    container.querySelector("#kmRunBtn").addEventListener("click", () => { for (let i = 0; i < 25; i++) if (!stepOnce()) break; draw(); });

    generatePoints("tri");
    resetAll(true);
  }

  /* ==================== 3. DBSCAN 密度聚类与 k-距离诊断实验室 ==================== */
  function renderDbscanLab(container) {
    container.innerHTML = `
      <div class="lab-shell">
        <div class="lab-workbench">
          <div class="lab-col">
            <div class="lab-panel">
              <div class="lab-panel-title">非球形空间分布与密度参数</div>
              <div class="lab-field-grid">
                <label class="lab-field">经典空间分布预设
                  <select id="dbPreset" class="lab-select">
                    <option value="moons">双月牙非球形簇 + 离群噪声</option>
                    <option value="rings">同心圆环空间簇 + 噪声</option>
                    <option value="multi">多密度聚集区 + 离散噪声</option>
                  </select>
                </label>
                <label class="lab-field">
                  <span class="lab-field-row"><span>邻域半径 ε（px）</span><strong id="dbEpsVal">44</strong></span>
                  <input type="range" id="dbEps" min="18" max="90" value="44" />
                </label>
                <label class="lab-field">
                  <span class="lab-field-row"><span>核心点最小邻域点数 MinPts</span><strong id="dbMinVal">4</strong></span>
                  <input type="range" id="dbMin" min="2" max="10" value="4" />
                </label>
                <label class="lab-field-row" style="font-size:0.82rem;">
                  <span><input type="checkbox" id="dbShowCircles" /> 叠加显示核心点 ε 邻域圆</span>
                </label>
              </div>
              <div class="lab-legend">
                <span class="legend-item"><span class="legend-dot" style="background:#2563eb"></span>核心点（实心）</span>
                <span class="legend-item"><span class="legend-dot" style="border:2px solid #2563eb;background:#fff"></span>边界点（空心）</span>
                <span class="legend-item"><span style="color:#64748b;font-weight:700">×</span>噪声点（离群）</span>
              </div>
            </div>

            <div class="lab-panel">
              <div class="lab-panel-title">点类别统计与 k-距离拐点诊断图（k = MinPts）</div>
              <div id="dbMetrics" class="lab-metrics-grid"></div>
              <canvas id="dbKdistCanvas" width="320" height="175" style="width:100%;height:auto;border:1px solid var(--border-subtle);border-radius:6px;"></canvas>
            </div>
          </div>

          <div class="lab-col">
            <div class="lab-panel">
              <div class="lab-panel-title">DBSCAN 空间密度聚类画布（点击画布可投放新空间点或噪声点）</div>
              <div class="lab-canvas-wrap" style="border:none;padding:0;">
                <canvas id="dbCanvas" width="760" height="470"></canvas>
                <div id="dbStatus" class="lab-status-bar"></div>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    const canvas = container.querySelector("#dbCanvas");
    const ctx = canvas.getContext("2d");
    const kCanvas = container.querySelector("#dbKdistCanvas");
    const kCtx = kCanvas.getContext("2d");
    let points = [];

    function seed(type) {
      points = [];
      if (type === "moons") {
        for (let i = 0; i < 48; i++) {
          const a = (i / 47) * Math.PI;
          points.push({ x: 280 + Math.cos(a) * 145 + (Math.random() - 0.5) * 20, y: 245 - Math.sin(a) * 130 + (Math.random() - 0.5) * 20, c: -1, role: "noise" });
          points.push({ x: 430 - Math.cos(a) * 145 + (Math.random() - 0.5) * 20, y: 225 + Math.sin(a) * 130 + (Math.random() - 0.5) * 20, c: -1, role: "noise" });
        }
      } else if (type === "rings") {
        for (let i = 0; i < 55; i++) {
          const a = (i / 55) * Math.PI * 2;
          points.push({ x: 380 + Math.cos(a) * 175 + (Math.random() - 0.5) * 16, y: 235 + Math.sin(a) * 165 + (Math.random() - 0.5) * 16, c: -1, role: "noise" });
        }
        for (let i = 0; i < 32; i++) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * 58;
          points.push({ x: 380 + Math.cos(a) * r, y: 235 + Math.sin(a) * r, c: -1, role: "noise" });
        }
      } else {
        const specs = [[175, 145, 32, 42], [565, 165, 28, 72], [385, 350, 30, 56]];
        for (const [cx, cy, n, rad] of specs) {
          for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * rad;
            points.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, c: -1, role: "noise" });
          }
        }
      }
      // 注入 6 个噪声点
      [[75, 70], [690, 85], [85, 415], [685, 410], [385, 45], [695, 240]].forEach(([x, y]) => {
        points.push({ x, y, c: -1, role: "noise" });
      });
    }

    function runAndDraw() {
      const eps = Number(container.querySelector("#dbEps").value);
      const minPts = Number(container.querySelector("#dbMin").value);
      const showCircles = container.querySelector("#dbShowCircles").checked;
      const eps2 = eps * eps;

      const neighbors = points.map((p, i) => {
        const list = [];
        for (let j = 0; j < points.length; j++) {
          if ((p.x - points[j].x) ** 2 + (p.y - points[j].y) ** 2 <= eps2) list.push(j);
        }
        return list;
      });

      const isCore = neighbors.map((nb) => nb.length >= minPts);
      const visited = new Array(points.length).fill(false);
      points.forEach((p) => { p.c = -1; p.role = "noise"; });
      let cid = 0;

      for (let i = 0; i < points.length; i++) {
        if (visited[i] || !isCore[i]) continue;
        const queue = [i];
        visited[i] = true;
        while (queue.length) {
          const cur = queue.shift();
          points[cur].c = cid;
          points[cur].role = isCore[cur] ? "core" : "border";
          if (isCore[cur]) {
            for (const nb of neighbors[cur]) {
              if (!visited[nb]) { visited[nb] = true; queue.push(nb); }
              else if (points[nb].c === -1) { points[nb].c = cid; points[nb].role = isCore[nb] ? "core" : "border"; }
            }
          }
        }
        cid++;
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (showCircles) {
        points.forEach((p) => {
          if (p.role === "core") {
            ctx.beginPath();
            ctx.arc(p.x, p.y, eps, 0, Math.PI * 2);
            ctx.fillStyle = COLORS[p.c % COLORS.length] + "0d";
            ctx.fill();
            ctx.strokeStyle = COLORS[p.c % COLORS.length] + "35";
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        });
      }

      points.forEach((p) => {
        if (p.role === "noise") {
          ctx.strokeStyle = "#64748b";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(p.x - 4.5, p.y - 4.5); ctx.lineTo(p.x + 4.5, p.y + 4.5);
          ctx.moveTo(p.x + 4.5, p.y - 4.5); ctx.lineTo(p.x - 4.5, p.y + 4.5);
          ctx.stroke();
        } else if (p.role === "core") {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
          ctx.fillStyle = COLORS[p.c % COLORS.length];
          ctx.fill();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.4;
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.strokeStyle = COLORS[p.c % COLORS.length];
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }
      });

      const coreN = points.filter((p) => p.role === "core").length;
      const borderN = points.filter((p) => p.role === "border").length;
      const noiseN = points.filter((p) => p.role === "noise").length;

      container.querySelector("#dbMetrics").innerHTML = `
        <div class="metric-box metric-ok"><span>识别簇数</span><strong>${cid} 个</strong></div>
        <div class="metric-box"><span>核心 / 边界点</span><strong>${coreN} / ${borderN}</strong></div>
        <div class="metric-box"><span>噪声离群点</span><strong>${noiseN} 个</strong></div>`;
      container.querySelector("#dbStatus").textContent =
        `DBSCAN 无需预设簇数 K，可精准识别任意形状空间簇并剔除 ${noiseN} 个离群噪声点`;

      // 绘制 k-距离排序图
      const kdists = points.map((p, i) => {
        const ds = points.map((q, j) => (i === j ? Infinity : Math.hypot(p.x - q.x, p.y - q.y))).sort((a, b) => a - b);
        return ds[Math.min(minPts - 1, ds.length - 1)] || 0;
      }).sort((a, b) => b - a);

      kCtx.clearRect(0, 0, kCanvas.width, kCanvas.height);
      const pad = { l: 34, r: 12, t: 16, b: 22 };
      const w = kCanvas.width - pad.l - pad.r, h = kCanvas.height - pad.t - pad.b;
      const maxD = Math.max(...kdists, eps + 10, 1);

      kCtx.strokeStyle = "#e2e8f0";
      kCtx.beginPath(); kCtx.moveTo(pad.l, pad.t); kCtx.lineTo(pad.l, pad.t + h); kCtx.lineTo(pad.l + w, pad.t + h); kCtx.stroke();

      kCtx.beginPath();
      kdists.forEach((d, i) => {
        const x = pad.l + (w * i) / Math.max(1, kdists.length - 1);
        const y = pad.t + h * (1 - d / maxD);
        if (i === 0) kCtx.moveTo(x, y); else kCtx.lineTo(x, y);
      });
      kCtx.strokeStyle = "#2563eb";
      kCtx.lineWidth = 2;
      kCtx.stroke();

      // 当前 ε 水平参考线
      const epsY = pad.t + h * (1 - eps / maxD);
      kCtx.beginPath();
      kCtx.setLineDash([4, 3]);
      kCtx.moveTo(pad.l, epsY); kCtx.lineTo(pad.l + w, epsY);
      kCtx.strokeStyle = "#e11d48";
      kCtx.stroke();
      kCtx.setLineDash([]);
      kCtx.fillStyle = "#e11d48";
      kCtx.font = "11px sans-serif";
      kCtx.fillText(`当前 ε=${eps}`, pad.l + 6, Math.max(14, epsY - 4));
    }

    canvas.addEventListener("click", (e) => {
      const rect = canvas.getBoundingClientRect();
      points.push({
        x: ((e.clientX - rect.left) / rect.width) * canvas.width,
        y: ((e.clientY - rect.top) / rect.height) * canvas.height,
        c: -1, role: "noise",
      });
      runAndDraw();
    });
    container.querySelector("#dbPreset").addEventListener("change", (e) => { seed(e.target.value); runAndDraw(); });
    container.querySelector("#dbEps").addEventListener("input", (e) => { container.querySelector("#dbEpsVal").textContent = e.target.value; runAndDraw(); });
    container.querySelector("#dbMin").addEventListener("input", (e) => { container.querySelector("#dbMinVal").textContent = e.target.value; runAndDraw(); });
    container.querySelector("#dbShowCircles").addEventListener("change", runAndDraw);

    seed("moons");
    runAndDraw();
  }

  /* ==================== 4. Dijkstra 空间路网与可达性实验室 ==================== */
  function renderDijkstraLab(container) {
    const nodes = [
      { id: "N1", name: "茶叶产区", x: 75, y: 230 },
      { id: "N2", name: "北山枢纽", x: 205, y: 95 },
      { id: "N3", name: "河谷镇", x: 220, y: 365 },
      { id: "N4", name: "中转仓A", x: 355, y: 190 },
      { id: "N5", name: "高速口", x: 380, y: 350 },
      { id: "N6", name: "东岭驿", x: 505, y: 95 },
      { id: "N7", name: "物流园", x: 530, y: 255 },
      { id: "N8", name: "南港站", x: 545, y: 405 },
      { id: "N9", name: "城郊环线", x: 665, y: 155 },
      { id: "N10", name: "中心市场", x: 690, y: 315 },
    ];
    let edges = [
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

    container.innerHTML = `
      <div class="lab-shell">
        <div class="lab-workbench">
          <div class="lab-col">
            <div class="lab-panel">
              <div class="lab-panel-title">路网起终点与服务区可达性设置</div>
              <div class="lab-field-grid">
                <label class="lab-field">起始节点（Origin）
                  <select id="djStart" class="lab-select">${nodes.map((n) => `<option value="${n.id}" ${n.id === "N1" ? "selected" : ""}>${n.id} · ${n.name}</option>`).join("")}</select>
                </label>
                <label class="lab-field">目标节点（Destination）
                  <select id="djEnd" class="lab-select">${nodes.map((n) => `<option value="${n.id}" ${n.id === "N10" ? "selected" : ""}>${n.id} · ${n.name}</option>`).join("")}</select>
                </label>
                <label class="lab-field">
                  <span class="lab-field-row"><span>服务区等时圈阻抗阈值</span><strong id="djRadVal">12</strong></span>
                  <input type="range" id="djRad" min="4" max="28" value="12" />
                </label>
              </div>
              <div class="lab-actions-row">
                <button type="button" class="btn btn-ghost" id="djResetBtn">恢复全部通车</button>
              </div>
              <div style="font-size:0.78rem;color:var(--ink-muted);">提示：在右侧路网画布中<strong>直接点击任意路段</strong>，可切换该路段为「施工封控（断开）」以观察重路由。</div>
            </div>
            <div class="lab-panel">
              <div class="lab-panel-title">Dijkstra 全节点最短路径与服务区诊断表</div>
              <div id="djTableWrap" style="max-height:260px;overflow:auto;"></div>
            </div>
          </div>

          <div class="lab-col">
            <div class="lab-panel">
              <div class="lab-panel-title">空间道路网络拓扑图（绿色：最优路径 ｜ 蓝色虚环：服务区内可达节点 ｜ 红色虚线：封控路段）</div>
              <div class="lab-canvas-wrap" style="border:none;padding:0;">
                <canvas id="djCanvas" width="760" height="470"></canvas>
                <div id="djStatus" class="lab-status-bar"></div>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    const canvas = container.querySelector("#djCanvas");
    const ctx = canvas.getContext("2d");
    const nodeMap = Object.fromEntries(nodes.map((n) => [n.id, n]));

    function solveAndDraw() {
      const start = container.querySelector("#djStart").value;
      const end = container.querySelector("#djEnd").value;
      const serviceLimit = Number(container.querySelector("#djRad").value);

      const dist = {}, prev = {};
      const unvisited = new Set(nodes.map((n) => n.id));
      nodes.forEach((n) => (dist[n.id] = Infinity));
      dist[start] = 0;

      while (unvisited.size) {
        let u = null;
        for (const id of unvisited) if (u === null || dist[id] < dist[u]) u = id;
        if (dist[u] === Infinity) break;
        unvisited.delete(u);
        for (const e of edges) {
          if (e.blocked) continue;
          const nb = e.u === u ? e.v : e.v === u ? e.u : null;
          if (nb && unvisited.has(nb) && dist[u] + e.w < dist[nb]) {
            dist[nb] = dist[u] + e.w;
            prev[nb] = u;
          }
        }
      }

      const path = [];
      if (dist[end] < Infinity) {
        let cur = end;
        while (cur) { path.unshift(cur); cur = prev[cur]; }
      }
      const pathEdges = new Set();
      for (let i = 0; i < path.length - 1; i++) {
        pathEdges.add(`${path[i]}-${path[i + 1]}`);
        pathEdges.add(`${path[i + 1]}-${path[i]}`);
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const e of edges) {
        const na = nodeMap[e.u], nb = nodeMap[e.v];
        const onPath = !e.blocked && pathEdges.has(`${e.u}-${e.v}`);
        ctx.beginPath();
        ctx.moveTo(na.x, na.y); ctx.lineTo(nb.x, nb.y);
        if (e.blocked) {
          ctx.setLineDash([6, 5]);
          ctx.strokeStyle = "#ef4444";
          ctx.lineWidth = 2.2;
        } else {
          ctx.setLineDash([]);
          ctx.strokeStyle = onPath ? "#0d9488" : "#cbd5e1";
          ctx.lineWidth = onPath ? 4.5 : 2.2;
        }
        ctx.stroke();
        ctx.setLineDash([]);

        const mx = (na.x + nb.x) / 2, my = (na.y + nb.y) / 2;
        ctx.fillStyle = e.blocked ? "#fef2f2" : "#ffffff";
        ctx.fillRect(mx - 14, my - 10, 28, 20);
        ctx.fillStyle = e.blocked ? "#dc2626" : onPath ? "#0f766e" : "#475569";
        ctx.font = "600 11px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(e.blocked ? "封" : String(e.w), mx, my);
      }

      for (const n of nodes) {
        const inService = dist[n.id] <= serviceLimit;
        const isTerminal = n.id === start || n.id === end;
        const onPath = path.includes(n.id);

        if (inService) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, 26, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(37, 99, 235, 0.35)";
          ctx.setLineDash([4, 3]);
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.beginPath();
        ctx.arc(n.x, n.y, 18, 0, Math.PI * 2);
        ctx.fillStyle = isTerminal ? "#0f172a" : onPath ? "#0d9488" : "#ffffff";
        ctx.fill();
        ctx.strokeStyle = isTerminal || onPath ? "#0f172a" : "#94a3b8";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = isTerminal || onPath ? "#ffffff" : "#0f172a";
        ctx.font = "700 12px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(n.id, n.x, n.y);

        ctx.fillStyle = "#334155";
        ctx.font = "500 11px sans-serif";
        ctx.fillText(n.name, n.x, n.y + 30);
      }

      const reachableCnt = nodes.filter((n) => dist[n.id] <= serviceLimit).length;
      container.querySelector("#djTableWrap").innerHTML = `
        <table class="lab-table">
          <thead><tr><th>节点</th><th>最短阻抗</th><th>前驱</th><th>服务区</th></tr></thead>
          <tbody>
            ${nodes.map((n) => `
              <tr>
                <td>${n.id} (${n.name})</td>
                <td><strong>${dist[n.id] < Infinity ? dist[n.id] : "不可达"}</strong></td>
                <td>${prev[n.id] || "-"}</td>
                <td class="${dist[n.id] <= serviceLimit ? "cell-best" : ""}">${dist[n.id] <= serviceLimit ? "覆盖" : "超出"}</td>
              </tr>`).join("")}
          </tbody>
        </table>`;

      container.querySelector("#djStatus").textContent =
        path.length
          ? `最优路径：${path.join(" → ")} ｜ 总阻抗：${dist[end]} ｜ 阻抗 ≤ ${serviceLimit} 服务区覆盖 ${reachableCnt}/${nodes.length} 个节点`
          : `警告：当前路段封控导致 ${start} 无法到达 ${end}！请点击红色封控路段恢复通行。`;
    }

    canvas.addEventListener("click", (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
      const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
      let bestEdge = null, bestD = 16;
      for (const edge of edges) {
        const a = nodeMap[edge.u], b = nodeMap[edge.v];
        const dx = b.x - a.x, dy = b.y - a.y;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
        const d = Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy));
        if (d < bestD) { bestD = d; bestEdge = edge; }
      }
      if (bestEdge) {
        bestEdge.blocked = !bestEdge.blocked;
        solveAndDraw();
      }
    });

    container.querySelector("#djStart").addEventListener("change", solveAndDraw);
    container.querySelector("#djEnd").addEventListener("change", solveAndDraw);
    container.querySelector("#djRad").addEventListener("input", (e) => { container.querySelector("#djRadVal").textContent = e.target.value; solveAndDraw(); });
    container.querySelector("#djResetBtn").addEventListener("click", () => { edges.forEach((e) => (e.blocked = false)); solveAndDraw(); });
    solveAndDraw();
  }

  /* ==================== 5. Fisher / 马氏距离判别分类实验室 ==================== */
  function renderDiscriminantLab(container) {
    // 真实鸢尾花子集（花萼长度 cm, 花瓣长度 cm）
    const baseClasses = [
      { name: "山鸢尾 (Setosa)", color: "#2563eb", pts: [[5.1,1.4],[4.9,1.4],[4.7,1.3],[5.0,1.4],[5.4,1.7],[4.6,1.4],[5.0,1.5],[4.4,1.4],[5.4,1.5],[4.8,1.6],[5.7,1.5],[5.1,1.5]] },
      { name: "变色鸢尾 (Versicolor)", color: "#0d9488", pts: [[7.0,4.7],[6.4,4.5],[6.9,4.9],[5.5,4.0],[6.5,4.6],[5.7,4.5],[6.3,4.7],[4.9,3.3],[6.6,4.6],[5.2,3.9],[6.0,4.5],[6.1,4.7]] },
      { name: "维吉尼亚 (Virginica)", color: "#ea580c", pts: [[6.3,6.0],[5.8,5.1],[7.1,5.9],[6.3,5.6],[6.5,5.8],[7.6,6.6],[6.7,5.8],[7.2,6.1],[6.5,5.1],[6.4,5.3],[6.8,5.5],[6.9,5.4]] },
    ];
    let classes = JSON.parse(JSON.stringify(baseClasses));
    let testPt = { x: 6.1, y: 4.9 };

    container.innerHTML = `
      <div class="lab-shell">
        <div class="lab-workbench">
          <div class="lab-col">
            <div class="lab-panel">
              <div class="lab-panel-title">判别函数模型与交互模式</div>
              <div class="lab-field-grid">
                <label class="lab-field">判别距离准则
                  <select id="dcMetric" class="lab-select">
                    <option value="lda">Fisher 线性判别（共协方差马氏距离）</option>
                    <option value="euclid">欧氏最近质心判别（对比）</option>
                  </select>
                </label>
                <label class="lab-field">画布点击行为
                  <select id="dcMode" class="lab-select">
                    <option value="test">投放待判别未知样本（黑色星点）</option>
                    <option value="0">补充训练样本：山鸢尾</option>
                    <option value="1">补充训练样本：变色鸢尾</option>
                    <option value="2">补充训练样本：维吉尼亚</option>
                  </select>
                </label>
              </div>
              <div class="lab-actions-row">
                <button type="button" class="btn btn-ghost" id="dcResetBtn">重置鸢尾花样本</button>
              </div>
            </div>

            <div class="lab-panel">
              <div class="lab-panel-title">待测样本判别结果与混淆矩阵评估</div>
              <div id="dcMetrics" class="lab-metrics-grid"></div>
              <div id="dcConfWrap" style="margin-top:8px;"></div>
            </div>
          </div>

          <div class="lab-col">
            <div class="lab-panel">
              <div class="lab-panel-title">鸢尾花二维特征空间（横轴：花萼长度 4–8 cm ｜ 纵轴：花瓣长度 1–7 cm ｜ 虚线椭圆为 1.5σ 置信域）</div>
              <div class="lab-canvas-wrap" style="border:none;padding:0;">
                <canvas id="dcCanvas" width="760" height="470"></canvas>
                <div id="dcStatus" class="lab-status-bar"></div>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    const canvas = container.querySelector("#dcCanvas");
    const ctx = canvas.getContext("2d");
    const pad = { l: 48, r: 24, t: 22, b: 36 };
    const toPx = (x, y) => [
      pad.l + ((x - 4.0) / 4.0) * (canvas.width - pad.l - pad.r),
      canvas.height - pad.b - ((y - 0.8) / 6.2) * (canvas.height - pad.t - pad.b),
    ];
    const fromPx = (px, py) => ({
      x: 4.0 + ((px - pad.l) / (canvas.width - pad.l - pad.r)) * 4.0,
      y: 0.8 + ((canvas.height - pad.b - py) / (canvas.height - pad.t - pad.b)) * 6.2,
    });

    function computeModel() {
      const means = classes.map((c) => {
        const mx = c.pts.reduce((s, p) => s + p[0], 0) / c.pts.length;
        const my = c.pts.reduce((s, p) => s + p[1], 0) / c.pts.length;
        return [mx, my];
      });
      // Pooled within-class covariance matrix Sw / (N - K)
      let sxx = 0, sxy = 0, syy = 0, totalN = 0;
      const classCovs = classes.map((c, idx) => {
        const [mx, my] = means[idx];
        let cxx = 0, cxy = 0, cyy = 0;
        c.pts.forEach(([x, y]) => {
          cxx += (x - mx) ** 2; cxy += (x - mx) * (y - my); cyy += (y - my) ** 2;
        });
        sxx += cxx; sxy += cxy; syy += cyy; totalN += c.pts.length;
        const d = Math.max(1, c.pts.length - 1);
        return [cxx / d, cxy / d, cyy / d];
      });
      const df = Math.max(1, totalN - classes.length);
      const a = sxx / df + 1e-4, b = sxy / df, d = syy / df + 1e-4;
      const det = a * d - b * b;
      const inv = [d / det, -b / det, a / det]; // [inv00, inv01, inv11]
      return { means, inv, classCovs };
    }

    function predict(x, y, model, metric) {
      const dists = model.means.map(([mx, my]) => {
        const dx = x - mx, dy = y - my;
        if (metric === "euclid") return Math.hypot(dx, dy);
        return Math.sqrt(Math.max(0, model.inv[0] * dx * dx + 2 * model.inv[1] * dx * dy + model.inv[2] * dy * dy));
      });
      const best = dists.indexOf(Math.min(...dists));
      return { best, dists };
    }

    function draw() {
      const metric = container.querySelector("#dcMetric").value;
      const model = computeModel();
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // 判别区域底色
      const step = 8;
      for (let px = pad.l; px < canvas.width - pad.r; px += step) {
        for (let py = pad.t; py < canvas.height - pad.b; py += step) {
          const pt = fromPx(px + 4, py + 4);
          const { best } = predict(pt.x, pt.y, model, metric);
          ctx.fillStyle = classes[best].color + "18";
          ctx.fillRect(px, py, step, step);
        }
      }

      // 坐标轴与刻度
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, canvas.height - pad.b); ctx.lineTo(canvas.width - pad.r, canvas.height - pad.b);
      ctx.stroke();
      ctx.fillStyle = "#64748b";
      ctx.font = "11px sans-serif";
      for (let xv = 4; xv <= 8; xv += 1) {
        const [px] = toPx(xv, 0.8);
        ctx.textAlign = "center";
        ctx.fillText(`${xv}.0`, px, canvas.height - pad.b + 16);
      }
      for (let yv = 1; yv <= 7; yv += 1) {
        const [, py] = toPx(4, yv);
        ctx.textAlign = "right";
        ctx.fillText(`${yv}.0`, pad.l - 8, py + 4);
      }

      // 绘制各类 1.5σ 置信椭圆与样本点
      classes.forEach((cls, idx) => {
        const [mx, my] = model.means[idx];
        const [cxx, cxy, cyy] = model.classCovs[idx];
        const trace = cxx + cyy;
        const disc = Math.sqrt(Math.max(0, (cxx - cyy) ** 2 + 4 * cxy * cxy));
        const l1 = Math.sqrt(Math.max(0.01, (trace + disc) / 2)) * 1.5;
        const l2 = Math.sqrt(Math.max(0.01, (trace - disc) / 2)) * 1.5;
        const theta = 0.5 * Math.atan2(2 * cxy, cxx - cyy);

        ctx.beginPath();
        for (let t = 0; t <= 48; t++) {
          const ang = (t / 48) * Math.PI * 2;
          const ex = mx + l1 * Math.cos(ang) * Math.cos(theta) - l2 * Math.sin(ang) * Math.sin(theta);
          const ey = my + l1 * Math.cos(ang) * Math.sin(theta) + l2 * Math.sin(ang) * Math.cos(theta);
          const [epx, epy] = toPx(ex, ey);
          if (t === 0) ctx.moveTo(epx, epy); else ctx.lineTo(epx, epy);
        }
        ctx.strokeStyle = cls.color + "99";
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.setLineDash([]);

        cls.pts.forEach(([x, y]) => {
          const [px, py] = toPx(x, y);
          ctx.beginPath(); ctx.arc(px, py, 5.5, 0, Math.PI * 2);
          ctx.fillStyle = cls.color; ctx.fill();
          ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.4; ctx.stroke();
        });

        const [mpx, mpy] = toPx(mx, my);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(mpx - 6, mpy - 6, 12, 12);
        ctx.strokeStyle = cls.color; ctx.lineWidth = 2.4; ctx.strokeRect(mpx - 6, mpy - 6, 12, 12);
      });

      // 待测样本
      const res = predict(testPt.x, testPt.y, model, metric);
      const [tpx, tpy] = toPx(testPt.x, testPt.y);
      ctx.beginPath(); ctx.arc(tpx, tpy, 9, 0, Math.PI * 2);
      ctx.fillStyle = "#0f172a"; ctx.fill();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5; ctx.stroke();

      // 计算混淆矩阵、OA 与 Kappa
      const cm = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      let total = 0, correct = 0;
      classes.forEach((cls, trueIdx) => {
        cls.pts.forEach(([x, y]) => {
          const p = predict(x, y, model, metric).best;
          cm[trueIdx][p]++;
          total++;
          if (p === trueIdx) correct++;
        });
      });
      const oa = correct / Math.max(1, total);
      let pe = 0;
      for (let k = 0; k < 3; k++) {
        const rowS = cm[k].reduce((a, b) => a + b, 0);
        const colS = cm[0][k] + cm[1][k] + cm[2][k];
        pe += (rowS * colS) / (total * total);
      }
      const kappa = pe < 1 ? (oa - pe) / (1 - pe) : 1;

      container.querySelector("#dcMetrics").innerHTML = `
        <div class="metric-box metric-ok"><span>总体精度 OA</span><strong>${(oa * 100).toFixed(1)}%</strong></div>
        <div class="metric-box"><span>Kappa 系数</span><strong>${kappa.toFixed(3)}</strong></div>`;
      container.querySelector("#dcConfWrap").innerHTML = `
        <table class="lab-table">
          <thead><tr><th>真实 \\ 预测</th><th>山鸢尾</th><th>变色</th><th>维吉尼亚</th></tr></thead>
          <tbody>
            ${["山鸢尾", "变色", "维吉尼亚"].map((n, i) => `<tr><th>${n}</th>${cm[i].map((v, j) => `<td class="${i === j ? "cell-best" : ""}">${v}</td>`).join("")}</tr>`).join("")}
          </tbody>
        </table>`;
      container.querySelector("#dcStatus").textContent =
        `待测点（花萼 ${testPt.x.toFixed(2)} cm，花瓣 ${testPt.y.toFixed(2)} cm）→ 判别为：${classes[res.best].name} ｜ 各类判别距离：[${res.dists.map((d) => d.toFixed(2)).join(", ")}]`;
    }

    canvas.addEventListener("click", (e) => {
      const rect = canvas.getBoundingClientRect();
      const pt = fromPx(((e.clientX - rect.left) / rect.width) * canvas.width, ((e.clientY - rect.top) / rect.height) * canvas.height);
      const mode = container.querySelector("#dcMode").value;
      if (mode === "test") testPt = pt;
      else classes[Number(mode)].pts.push([pt.x, pt.y]);
      draw();
    });
    container.querySelector("#dcMetric").addEventListener("change", draw);
    container.querySelector("#dcResetBtn").addEventListener("click", () => { classes = JSON.parse(JSON.stringify(baseClasses)); draw(); });
    draw();
  }

  global.LabsPart1 = {
    ahp: renderAhpLab,
    kmeans: renderKmeansLab,
    dbscan: renderDbscanLab,
    dijkstra: renderDijkstraLab,
    discriminant: renderDiscriminantLab,
  };
})(window);
