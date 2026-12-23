/**
 * 地理空间建模专业交互实验室（下）：
 * 6. OLS 回归与统计诊断（95%置信区间带 + t/F检验 + 调整R² + 残差诊断图）
 * 7. 空间插值（IDW 与 普通克里金 Ordinary Kriging 实时对比 + 球状半变异函数曲线 + LOOCV 交叉验证）
 * 8. 地理探测器三合一专业分析台（因子探测 q/F + 3×3 交互作用矩阵 + 风险区均值探测）
 * 9. 马尔可夫链区域演变预测（4阶转移矩阵 + 稳态分布 + 平均滞留时间 + 多期动态曲线）
 */
(function (global) {
  const COLORS = ["#2563eb", "#0d9488", "#ea580c", "#7c3aed", "#db2777", "#ca8a04"];

  /* ==================== 6. OLS 回归与统计诊断实验室 ==================== */
  function renderRegressionLab(container) {
    const PRESETS = {
      soil: {
        name: "土壤重金属 Cd 含量 vs 距工业区距离",
        xLabel: "距工业区距离 (km)",
        yLabel: "重金属 Cd (mg/kg)",
        pts: [[0.8,8.6],[1.4,7.9],[2.1,7.1],[2.8,6.5],[3.5,6.2],[4.2,5.1],[5.0,4.8],[5.9,3.9],[6.7,3.5],[7.4,2.8],[8.2,2.4],[9.1,1.9]],
      },
      uhi: {
        name: "城市热岛增温幅度 vs 建筑覆盖密度",
        xLabel: "建筑覆盖密度 (%)",
        yLabel: "地表增温 (°C)",
        pts: [[1.2,1.6],[2.0,2.3],[2.9,2.8],[3.8,3.6],[4.5,4.4],[5.3,5.2],[6.1,5.7],[7.0,6.8],[7.8,7.4],[8.5,8.2],[9.2,8.9]],
      },
    };
    let curPreset = PRESETS.soil;
    let pts = JSON.parse(JSON.stringify(curPreset.pts));

    container.innerHTML = `
      <div class="lab-shell">
        <div class="lab-workbench">
          <div class="lab-col">
            <div class="lab-panel">
              <div class="lab-panel-title">地理回归样本预设与操作</div>
              <div class="lab-field-grid">
                <label class="lab-field">课程数据集预设
                  <select id="rgPreset" class="lab-select">
                    <option value="soil">${PRESETS.soil.name}</option>
                    <option value="uhi">${PRESETS.uhi.name}</option>
                  </select>
                </label>
                <label class="lab-field-row" style="font-size:0.82rem;">
                  <span><input type="checkbox" id="rgCI" checked /> 绘制 95% 置信区间带</span>
                </label>
              </div>
              <div class="lab-actions-row">
                <button type="button" class="btn btn-ghost" id="rgResetBtn">重置样本</button>
                <button type="button" class="btn btn-ghost" id="rgClearBtn">清空重绘</button>
              </div>
              <div style="font-size:0.78rem;color:var(--ink-muted);">交互提示：画布<strong>左键点击</strong>新增观测点，<strong>右键点击</strong>删除最近点。</div>
            </div>

            <div class="lab-panel">
              <div class="lab-panel-title">OLS 统计检验与残差诊断（Residuals vs Fitted）</div>
              <div id="rgMetrics" class="lab-metrics-grid"></div>
              <canvas id="rgResidCanvas" width="320" height="165" style="width:100%;height:auto;border:1px solid var(--border-subtle);border-radius:6px;"></canvas>
            </div>
          </div>

          <div class="lab-col">
            <div class="lab-panel">
              <div class="lab-panel-title" id="rgPlotTitle">OLS 线性回归拟合与 95% 置信区间带</div>
              <div class="lab-canvas-wrap" style="border:none;padding:0;">
                <canvas id="rgCanvas" width="760" height="470"></canvas>
                <div id="rgStatus" class="lab-status-bar"></div>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    const canvas = container.querySelector("#rgCanvas");
    const ctx = canvas.getContext("2d");
    const rCanvas = container.querySelector("#rgResidCanvas");
    const rCtx = rCanvas.getContext("2d");
    const pad = { l: 48, r: 22, t: 22, b: 36 };
    const toPx = (x, y) => [
      pad.l + (x / 10) * (canvas.width - pad.l - pad.r),
      canvas.height - pad.b - (y / 10) * (canvas.height - pad.t - pad.b),
    ];
    const fromPx = (px, py) => [
      Math.max(0.1, Math.min(9.9, ((px - pad.l) / (canvas.width - pad.l - pad.r)) * 10)),
      Math.max(0.1, Math.min(9.9, ((canvas.height - pad.b - py) / (canvas.height - pad.t - pad.b)) * 10)),
    ];

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const showCI = container.querySelector("#rgCI").checked;

      // 网格与坐标轴
      ctx.strokeStyle = "#f1f5f9"; ctx.lineWidth = 1;
      for (let v = 0; v <= 10; v += 2) {
        const [gx] = toPx(v, 0), [, gy] = toPx(0, v);
        ctx.beginPath(); ctx.moveTo(gx, pad.t); ctx.lineTo(gx, canvas.height - pad.b); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(pad.l, gy); ctx.lineTo(canvas.width - pad.r, gy); ctx.stroke();
      }
      ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, canvas.height - pad.b); ctx.lineTo(canvas.width - pad.r, canvas.height - pad.b);
      ctx.stroke();

      ctx.fillStyle = "#64748b"; ctx.font = "11px sans-serif";
      for (let v = 0; v <= 10; v += 2) {
        const [gx] = toPx(v, 0), [, gy] = toPx(0, v);
        ctx.textAlign = "center"; ctx.fillText(String(v), gx, canvas.height - pad.b + 16);
        ctx.textAlign = "right"; ctx.fillText(String(v), pad.l - 8, gy + 4);
      }

      if (pts.length >= 3) {
        const n = pts.length;
        const mx = pts.reduce((s, p) => s + p[0], 0) / n;
        const my = pts.reduce((s, p) => s + p[1], 0) / n;
        let sxx = 0, sxy = 0, syy = 0;
        pts.forEach(([x, y]) => { sxx += (x - mx) ** 2; sxy += (x - mx) * (y - my); syy += (y - my) ** 2; });
        const b1 = sxx ? sxy / sxx : 0;
        const b0 = my - b1 * mx;
        const r = sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
        const r2 = r * r;
        const adjR2 = 1 - ((1 - r2) * (n - 1)) / Math.max(1, n - 2);
        const resids = pts.map(([x, y]) => y - (b0 + b1 * x));
        const sse = resids.reduce((s, e) => s + e * e, 0);
        const mse = sse / Math.max(1, n - 2);
        const se = Math.sqrt(mse);
        const seB1 = sxx ? se / Math.sqrt(sxx) : 1e-6;
        const tStat = Math.abs(b1 / seB1);
        const fStat = mse > 1e-9 ? (syy - sse) / mse : 0;
        const sig = tStat > 3.2 ? "p < 0.01 (***)" : tStat > 2.2 ? "p < 0.05 (*)" : "不显著";

        // 95% 置信区间带
        if (showCI && sxx > 0) {
          const upper = [], lower = [];
          for (let xv = 0; xv <= 10; xv += 0.25) {
            const yhat = b0 + b1 * xv;
            const half = 2.1 * se * Math.sqrt(1 / n + ((xv - mx) ** 2) / sxx);
            upper.push(toPx(xv, Math.min(10, yhat + half)));
            lower.push(toPx(xv, Math.max(0, yhat - half)));
          }
          ctx.beginPath();
          upper.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
          lower.reverse().forEach(([px, py]) => ctx.lineTo(px, py));
          ctx.closePath();
          ctx.fillStyle = "rgba(13, 148, 136, 0.14)";
          ctx.fill();
        }

        // 残差线段
        pts.forEach(([x, y]) => {
          const [px, py] = toPx(x, y);
          const [, predPy] = toPx(x, b0 + b1 * x);
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, predPy);
          ctx.strokeStyle = "rgba(225, 29, 72, 0.55)"; ctx.lineWidth = 1.6; ctx.stroke();
        });

        // 回归线
        const [x0, y0] = toPx(0, b0), [x1, y1] = toPx(10, b0 + b1 * 10);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
        ctx.strokeStyle = "#0f766e"; ctx.lineWidth = 2.8; ctx.stroke();

        container.querySelector("#rgMetrics").innerHTML = `
          <div class="metric-box"><span>R² / 调整 R²</span><strong>${r2.toFixed(3)} / ${adjR2.toFixed(3)}</strong></div>
          <div class="metric-box"><span>残差标准误 SE</span><strong>${se.toFixed(3)}</strong></div>
          <div class="metric-box ${tStat > 2.2 ? "metric-ok" : "metric-bad"}"><span>斜率 t 检验</span><strong>${tStat.toFixed(2)} (${sig})</strong></div>
          <div class="metric-box"><span>F 统计量</span><strong>${fStat.toFixed(2)}</strong></div>`;
        container.querySelector("#rgStatus").textContent =
          `回归方程：ŷ = ${b0.toFixed(3)} ${b1 >= 0 ? "+" : "−"} ${Math.abs(b1).toFixed(3)}x ｜ Pearson r = ${r.toFixed(3)} ｜ 样本量 n = ${n}`;

        // 残差诊断子图
        rCtx.clearRect(0, 0, rCanvas.width, rCanvas.height);
        const rp = { l: 32, r: 12, t: 18, b: 20 };
        const rw = rCanvas.width - rp.l - rp.r, rh = rCanvas.height - rp.t - rp.b;
        const maxR = Math.max(...resids.map(Math.abs), 0.5);
        const midY = rp.t + rh / 2;
        rCtx.strokeStyle = "#94a3b8"; rCtx.setLineDash([4, 3]);
        rCtx.beginPath(); rCtx.moveTo(rp.l, midY); rCtx.lineTo(rp.l + rw, midY); rCtx.stroke();
        rCtx.setLineDash([]);
        pts.forEach(([x], i) => {
          const rx = rp.l + (x / 10) * rw;
          const ry = midY - (resids[i] / maxR) * (rh / 2 - 6);
          rCtx.beginPath(); rCtx.arc(rx, ry, 4, 0, Math.PI * 2);
          rCtx.fillStyle = resids[i] >= 0 ? "#2563eb" : "#e11d48"; rCtx.fill();
        });
        rCtx.fillStyle = "#475569"; rCtx.font = "11px sans-serif";
        rCtx.fillText("残差诊断图（理想状态下应围绕 0 线随机均匀分布）", rp.l, 13);
      } else {
        container.querySelector("#rgMetrics").innerHTML = `<div class="metric-box"><span>提示</span><strong>至少需要 3 个点</strong></div>`;
        container.querySelector("#rgStatus").textContent = "请在画布上左键点击添加至少 3 个观测点以执行 OLS 统计诊断。";
      }

      pts.forEach(([x, y]) => {
        const [px, py] = toPx(x, y);
        ctx.beginPath(); ctx.arc(px, py, 5.8, 0, Math.PI * 2);
        ctx.fillStyle = "#0f172a"; ctx.fill();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.6; ctx.stroke();
      });
    }

    canvas.addEventListener("click", (e) => {
      const rect = canvas.getBoundingClientRect();
      pts.push(fromPx(((e.clientX - rect.left) / rect.width) * canvas.width, ((e.clientY - rect.top) / rect.height) * canvas.height));
      draw();
    });
    canvas.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      if (!pts.length) return;
      const rect = canvas.getBoundingClientRect();
      const [tx, ty] = fromPx(((e.clientX - rect.left) / rect.width) * canvas.width, ((e.clientY - rect.top) / rect.height) * canvas.height);
      let bestI = 0, bestD = Infinity;
      pts.forEach(([x, y], i) => { const d = Math.hypot(x - tx, y - ty); if (d < bestD) { bestD = d; bestI = i; } });
      if (bestD < 1.2) { pts.splice(bestI, 1); draw(); }
    });
    container.querySelector("#rgPreset").addEventListener("change", (e) => {
      curPreset = PRESETS[e.target.value];
      pts = JSON.parse(JSON.stringify(curPreset.pts));
      container.querySelector("#rgPlotTitle").textContent = `${curPreset.name}（横轴：${curPreset.xLabel} ｜ 纵轴：${curPreset.yLabel}）`;
      draw();
    });
    container.querySelector("#rgCI").addEventListener("change", draw);
    container.querySelector("#rgResetBtn").addEventListener("click", () => { pts = JSON.parse(JSON.stringify(curPreset.pts)); draw(); });
    container.querySelector("#rgClearBtn").addEventListener("click", () => { pts = []; draw(); });
    draw();
  }

  /* ==================== 7. 空间插值（IDW + 普通克里金对比）实验室 ==================== */
  function renderInterpolationLab(container) {
    const baseStations = [
      { x: 95, y: 85, v: 26 }, { x: 240, y: 110, v: 42 }, { x: 430, y: 95, v: 38 },
      { x: 645, y: 80, v: 18 }, { x: 145, y: 245, v: 64 }, { x: 350, y: 230, v: 78 },
      { x: 560, y: 215, v: 58 }, { x: 225, y: 385, v: 86 }, { x: 480, y: 370, v: 92 },
      { x: 670, y: 365, v: 68 },
    ];
    let stations = JSON.parse(JSON.stringify(baseStations));

    container.innerHTML = `
      <div class="lab-shell">
        <div class="lab-workbench">
          <div class="lab-col">
            <div class="lab-panel">
              <div class="lab-panel-title">空间插值模型与参数调节</div>
              <div class="lab-field-grid">
                <label class="lab-field">插值方法选择
                  <select id="ipMethod" class="lab-select">
                    <option value="kriging">普通克里金插值（Ordinary Kriging · 球状模型）</option>
                    <option value="idw">反距离权重插值（IDW）</option>
                  </select>
                </label>
                <label class="lab-field" id="ipIdwRow" style="display:none">
                  <span class="lab-field-row"><span>IDW 距离幂指数 p</span><strong id="ipPVal">2.0</strong></span>
                  <input type="range" id="ipP" min="0.5" max="4" step="0.5" value="2" />
                </label>
                <label class="lab-field" id="ipRangeRow">
                  <span class="lab-field-row"><span>克里金变程 Range (a)</span><strong id="ipRangeVal">340</strong></span>
                  <input type="range" id="ipRange" min="120" max="600" step="20" value="340" />
                </label>
                <label class="lab-field" id="ipNuggetRow">
                  <span class="lab-field-row"><span>块金效应 Nugget (C0)</span><strong id="ipNuggetVal">15</strong></span>
                  <input type="range" id="ipNugget" min="0" max="120" step="5" value="15" />
                </label>
                <label class="lab-field">
                  <span class="lab-field-row"><span>点击新增监测站观测值</span><strong id="ipNewVVal">75</strong></span>
                  <input type="range" id="ipNewV" min="5" max="100" value="75" />
                </label>
                <label class="lab-field-row" style="font-size:0.82rem;">
                  <span><input type="checkbox" id="ipContour" checked /> 叠加等值线（步长 15）</span>
                </label>
              </div>
              <div class="lab-actions-row">
                <button type="button" class="btn btn-ghost" id="ipResetBtn">重置 10 个监测站</button>
              </div>
            </div>

            <div class="lab-panel">
              <div class="lab-panel-title">留一法交叉验证（LOOCV）与半变异函数曲线</div>
              <div id="ipMetrics" class="lab-metrics-grid"></div>
              <canvas id="ipVarioCanvas" width="320" height="165" style="width:100%;height:auto;border:1px solid var(--border-subtle);border-radius:6px;"></canvas>
            </div>
          </div>

          <div class="lab-col">
            <div class="lab-panel">
              <div class="lab-panel-title">连续空间插值热力场与等值线（点击画布新增监测站点）</div>
              <div class="lab-canvas-wrap" style="border:none;padding:0;">
                <canvas id="ipCanvas" width="760" height="470"></canvas>
                <div id="ipStatus" class="lab-status-bar"></div>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    const canvas = container.querySelector("#ipCanvas");
    const ctx = canvas.getContext("2d");
    const vCanvas = container.querySelector("#ipVarioCanvas");
    const vCtx = vCanvas.getContext("2d");

    function sphericalGamma(h, nugget, sill, range) {
      if (h === 0) return 0;
      const c = Math.max(1, sill - nugget);
      if (h >= range) return nugget + c;
      const r = h / range;
      return nugget + c * (1.5 * r - 0.5 * r * r * r);
    }

    function solveLinear(A, b) {
      const n = b.length;
      const M = A.map((row, i) => [...row, b[i]]);
      for (let i = 0; i < n; i++) {
        let piv = i;
        for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[piv][i])) piv = r;
        [M[i], M[piv]] = [M[piv], M[i]];
        const div = M[i][i] || 1e-9;
        for (let j = i; j <= n; j++) M[i][j] /= div;
        for (let r = 0; r < n; r++) {
          if (r === i) continue;
          const f = M[r][i];
          for (let j = i; j <= n; j++) M[r][j] -= f * M[i][j];
        }
      }
      return M.map((row) => row[n]);
    }

    function buildKrigingSolver(pts, nugget, sill, range) {
      const n = pts.length;
      const A = Array.from({ length: n + 1 }, () => Array(n + 1).fill(0));
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
          A[i][j] = sphericalGamma(d, nugget, sill, range);
        }
        A[i][n] = 1;
        A[n][i] = 1;
      }
      return (x, y) => {
        const b = new Array(n + 1).fill(1);
        for (let i = 0; i < n; i++) {
          const d = Math.hypot(x - pts[i].x, y - pts[i].y);
          if (d < 1) return pts[i].v;
          b[i] = sphericalGamma(d, nugget, sill, range);
        }
        const w = solveLinear(A, b);
        let est = 0;
        for (let i = 0; i < n; i++) est += w[i] * pts[i].v;
        return est;
      };
    }

    function predictIdw(pts, x, y, p) {
      let num = 0, den = 0;
      for (const st of pts) {
        const d = Math.hypot(x - st.x, y - st.y);
        if (d < 1) return st.v;
        const w = 1 / Math.pow(d, p);
        num += w * st.v; den += w;
      }
      return den ? num / den : 50;
    }

    function valToColor(v) {
      const t = Math.max(0, Math.min(1, v / 100));
      return `hsl(${(1 - t) * 225}, 76%, 54%)`;
    }

    function draw() {
      const method = container.querySelector("#ipMethod").value;
      const p = Number(container.querySelector("#ipP").value);
      const range = Number(container.querySelector("#ipRange").value);
      const nugget = Number(container.querySelector("#ipNugget").value);
      const showContour = container.querySelector("#ipContour").checked;

      // 估算样本方差作为基台值参考
      const meanV = stations.reduce((s, st) => s + st.v, 0) / stations.length;
      const sill = Math.max(nugget + 80, stations.reduce((s, st) => s + (st.v - meanV) ** 2, 0) / stations.length * 1.4);

      const krigFn = method === "kriging" ? buildKrigingSolver(stations, nugget, sill, range) : null;
      const step = 10;
      const cols = Math.ceil(canvas.width / step);
      const rows = Math.ceil(canvas.height / step);
      const grid = Array.from({ length: rows }, () => new Float32Array(cols));

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * step + step / 2, y = r * step + step / 2;
          const v = method === "kriging" ? krigFn(x, y) : predictIdw(stations, x, y, p);
          grid[r][c] = v;
          ctx.fillStyle = valToColor(v);
          ctx.fillRect(c * step, r * step, step, step);
        }
      }

      // 简易等值线叠加（检测相邻网格跨越 15 倍数阈值）
      if (showContour) {
        ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
        for (let r = 0; r < rows - 1; r++) {
          for (let c = 0; c < cols - 1; c++) {
            const b0 = Math.floor(grid[r][c] / 15);
            if (b0 !== Math.floor(grid[r][c + 1] / 15) || b0 !== Math.floor(grid[r + 1][c] / 15)) {
              ctx.fillRect(c * step + 3, r * step + 3, 3, 3);
            }
          }
        }
      }

      stations.forEach((st) => {
        ctx.beginPath(); ctx.arc(st.x, st.y, 13, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff"; ctx.fill();
        ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = "#0f172a"; ctx.font = "700 11px sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(String(st.v), st.x, st.y);
      });

      // 留一法交叉验证 LOOCV
      let absErr = 0, sqErr = 0, totVar = 0;
      stations.forEach((st, idx) => {
        const sub = stations.filter((_, j) => j !== idx);
        const est = method === "kriging"
          ? buildKrigingSolver(sub, nugget, sill, range)(st.x, st.y)
          : predictIdw(sub, st.x, st.y, p);
        absErr += Math.abs(est - st.v);
        sqErr += (est - st.v) ** 2;
        totVar += (st.v - meanV) ** 2;
      });
      const mae = absErr / stations.length;
      const rmse = Math.sqrt(sqErr / stations.length);
      const r2 = totVar ? 1 - sqErr / totVar : 0;

      container.querySelector("#ipMetrics").innerHTML = `
        <div class="metric-box"><span>LOOCV MAE</span><strong>${mae.toFixed(2)}</strong></div>
        <div class="metric-box"><span>LOOCV RMSE</span><strong>${rmse.toFixed(2)}</strong></div>
        <div class="metric-box ${r2 > 0.5 ? "metric-ok" : ""}"><span>验证 R²</span><strong>${r2.toFixed(3)}</strong></div>`;
      container.querySelector("#ipStatus").textContent =
        `${method === "kriging" ? `普通克里金（变程 a=${range}, 块金 C0=${nugget}）` : `IDW 反距离权重（p=${p.toFixed(1)}）`} ｜ 监测站点：${stations.length} 个 ｜ 蓝(0) → 绿(50) → 红(100)`;

      // 绘制实验半变异函数散点 + 球状理论曲线
      vCtx.clearRect(0, 0, vCanvas.width, vCanvas.height);
      const vp = { l: 34, r: 12, t: 18, b: 22 };
      const vw = vCanvas.width - vp.l - vp.r, vh = vCanvas.height - vp.t - vp.b;
      const pairs = [];
      for (let i = 0; i < stations.length; i++) {
        for (let j = i + 1; j < stations.length; j++) {
          pairs.push({
            h: Math.hypot(stations[i].x - stations[j].x, stations[i].y - stations[j].y),
            g: 0.5 * (stations[i].v - stations[j].v) ** 2,
          });
        }
      }
      const maxH = Math.max(range * 1.2, 600);
      const maxG = Math.max(sill * 1.25, ...pairs.map((q) => q.g), 100);
      vCtx.strokeStyle = "#cbd5e1";
      vCtx.beginPath(); vCtx.moveTo(vp.l, vp.t); vCtx.lineTo(vp.l, vp.t + vh); vCtx.lineTo(vp.l + vw, vp.t + vh); vCtx.stroke();

      pairs.forEach((pr) => {
        const px = vp.l + Math.min(1, pr.h / maxH) * vw;
        const py = vp.t + vh * (1 - Math.min(1, pr.g / maxG));
        vCtx.beginPath(); vCtx.arc(px, py, 2.4, 0, Math.PI * 2);
        vCtx.fillStyle = "rgba(37, 99, 235, 0.45)"; vCtx.fill();
      });

      vCtx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const h = (i / 60) * maxH;
        const g = sphericalGamma(h, nugget, sill, range);
        const px = vp.l + (h / maxH) * vw;
        const py = vp.t + vh * (1 - Math.min(1, g / maxG));
        if (i === 0) vCtx.moveTo(px, py); else vCtx.lineTo(px, py);
      }
      vCtx.strokeStyle = "#0f766e"; vCtx.lineWidth = 2.2; vCtx.stroke();
      vCtx.fillStyle = "#475569"; vCtx.font = "11px sans-serif";
      vCtx.fillText("半变异函数 γ(h) 散点与球状理论曲线", vp.l + 2, 13);
    }

    canvas.addEventListener("click", (e) => {
      const rect = canvas.getBoundingClientRect();
      stations.push({
        x: ((e.clientX - rect.left) / rect.width) * canvas.width,
        y: ((e.clientY - rect.top) / rect.height) * canvas.height,
        v: Number(container.querySelector("#ipNewV").value),
      });
      draw();
    });
    container.querySelector("#ipMethod").addEventListener("change", (e) => {
      const isK = e.target.value === "kriging";
      container.querySelector("#ipIdwRow").style.display = isK ? "none" : "";
      container.querySelector("#ipRangeRow").style.display = isK ? "" : "none";
      container.querySelector("#ipNuggetRow").style.display = isK ? "" : "none";
      draw();
    });
    ["ipP", "ipRange", "ipNugget", "ipNewV"].forEach((id) => {
      container.querySelector("#" + id).addEventListener("input", (e) => {
        container.querySelector("#" + id + "Val").textContent = id === "ipP" ? Number(e.target.value).toFixed(1) : e.target.value;
        if (id !== "ipNewV") draw();
      });
    });
    container.querySelector("#ipContour").addEventListener("change", draw);
    container.querySelector("#ipResetBtn").addEventListener("click", () => { stations = JSON.parse(JSON.stringify(baseStations)); draw(); });
    draw();
  }

  /* ==================== 8. 地理探测器三合一专业分析台 ==================== */
  function renderGeoDetectorLab(container) {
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
    let activeTab = "factor";

    container.innerHTML = `
      <div class="lab-shell">
        <div class="lab-formula">
          空间分异性 q 统计量：q = 1 − [ ∑(Nh · σh²) / (N · σ²) ] ∈ [0, 1]　｜　q 值越大，因子 X 对空间分异 Y 的解释力越强
        </div>
        <div class="lab-workbench lab-workbench-wide">
          <div class="lab-col">
            <div class="lab-panel">
              <div class="lab-panel-title">土壤有机碳与 3 个空间环境因子样本表（可直接修改 Y 值实时重算）</div>
              <div id="gdTableWrap" style="max-height:420px;overflow:auto;"></div>
              <div class="lab-actions-row">
                <button type="button" class="btn btn-ghost" id="gdResetBtn">恢复默认样本</button>
              </div>
            </div>
          </div>

          <div class="lab-col">
            <div class="lab-panel">
              <div class="lab-subtabs" id="gdTabs">
                <button type="button" class="lab-subtab active" data-tab="factor">1. 因子探测</button>
                <button type="button" class="lab-subtab" data-tab="inter">2. 交互作用探测</button>
                <button type="button" class="lab-subtab" data-tab="risk">3. 风险区探测</button>
              </div>
              <div id="gdResultPane"></div>
            </div>
          </div>
        </div>
      </div>`;

    const factors = [
      { key: "x1", name: "X1 地貌类型" },
      { key: "x2", name: "X2 土地利用" },
      { key: "x3", name: "X3 降水等级" },
    ];

    function variance(arr) {
      if (arr.length <= 1) return 0;
      const m = arr.reduce((a, b) => a + b, 0) / arr.length;
      return arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length;
    }

    function calcFactor(keyFn) {
      const ys = rows.map((r) => r.y);
      const N = ys.length;
      const sst = N * variance(ys);
      const groups = {};
      rows.forEach((r) => { const k = keyFn(r); (groups[k] = groups[k] || []).push(r.y); });
      let ssw = 0;
      Object.values(groups).forEach((g) => { ssw += g.length * variance(g); });
      const q = sst > 0 ? Math.max(0, Math.min(1, 1 - ssw / sst)) : 0;
      const L = Object.keys(groups).length;
      const fStat = L > 1 && N > L && q < 1 ? ((N - L) / (L - 1)) * (q / (1 - q)) : 0;
      return { q, fStat, groups };
    }

    function classifyInter(q1, q2, q12) {
      const minQ = Math.min(q1, q2), maxQ = Math.max(q1, q2);
      if (q12 < minQ) return "非线性减弱";
      if (q12 >= minQ && q12 <= maxQ) return "单因子非线性减弱";
      if (q12 > maxQ && q12 < q1 + q2) return "双因子增强";
      if (Math.abs(q12 - (q1 + q2)) < 1e-4) return "相互独立";
      return "非线性增强";
    }

    function renderResult() {
      const pane = container.querySelector("#gdResultPane");
      const stats = factors.map((f) => ({ ...f, ...calcFactor((r) => r[f.key]) }));

      if (activeTab === "factor") {
        const sorted = [...stats].sort((a, b) => b.q - a.q);
        pane.innerHTML = `
          <div class="lab-metrics-grid" style="margin-bottom:14px;">
            ${sorted.map((s) => `<div class="metric-box ${s.q > 0.5 ? "metric-ok" : ""}"><span>${s.name}</span><strong>q = ${s.q.toFixed(4)}</strong></div>`).join("")}
          </div>
          <div class="lab-bars" style="margin-bottom:14px;">
            ${sorted.map((s, idx) => `
              <div class="bar-row">
                <div class="bar-label"><span>${s.name}</span><strong>解释力 ${(s.q * 100).toFixed(1)}%（F = ${s.fStat.toFixed(2)}）</strong></div>
                <div class="bar-track"><div class="bar-fill" style="width:${(s.q * 100).toFixed(1)}%;background:${COLORS[idx]}"></div></div>
              </div>`).join("")}
          </div>
          <div class="lab-alert ok">主导驱动因子为 <strong>${sorted[0].name}</strong>，单独解释了空间分异的 <strong>${(sorted[0].q * 100).toFixed(1)}%</strong>。</div>`;
      } else if (activeTab === "inter") {
        let html = `<table class="lab-table"><thead><tr><th>交互矩阵</th>${factors.map((f) => `<th>${f.name}</th>`).join("")}</tr></thead><tbody>`;
        factors.forEach((f1, i) => {
          html += `<tr><th>${f1.name}</th>`;
          factors.forEach((f2, j) => {
            if (j > i) { html += `<td class="cell-recip">-</td>`; }
            else if (i === j) { html += `<td class="cell-diag">${stats[i].q.toFixed(3)}</td>`; }
            else {
              const inter = calcFactor((r) => `${r[f1.key]}|${r[f2.key]}`);
              const type = classifyInter(stats[i].q, stats[j].q, inter.q);
              html += `<td class="${type.includes("增强") ? "cell-best" : "cell-highlight"}"><strong>${inter.q.toFixed(3)}</strong><br/><small>${type}</small></td>`;
            }
          });
          html += `</tr>`;
        });
        html += `</tbody></table>`;
        pane.innerHTML = `${html}<div style="margin-top:10px;font-size:0.8rem;color:var(--ink-muted);">判定规则：q(X1∩X2) &gt; max(q1,q2) 为双因子增强；q(X1∩X2) &gt; q1+q2 为非线性增强。</div>`;
      } else {
        pane.innerHTML = stats.map((st) => {
          const entries = Object.entries(st.groups).map(([k, vals]) => {
            const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
            const sd = Math.sqrt(variance(vals));
            return { k, n: vals.length, mean, sd };
          }).sort((a, b) => b.mean - a.mean);
          return `
            <div style="margin-bottom:14px;">
              <div style="font-weight:700;font-size:0.84rem;margin-bottom:6px;">${st.name} 分层均值对比</div>
              <table class="lab-table">
                <thead><tr><th>分区类别</th><th>样本数</th><th>均值 Y</th><th>标准差</th><th>风险等级</th></tr></thead>
                <tbody>
                  ${entries.map((e, idx) => `<tr><td>${e.k}</td><td>${e.n}</td><td><strong>${e.mean.toFixed(2)}</strong></td><td>${e.sd.toFixed(2)}</td><td class="${idx === 0 ? "cell-highlight" : ""}">${idx === 0 ? "高值区" : idx === entries.length - 1 ? "低值区" : "中值区"}</td></tr>`).join("")}
                </tbody>
              </table>
            </div>`;
        }).join("");
      }
    }

    function renderTable() {
      const wrap = container.querySelector("#gdTableWrap");
      wrap.innerHTML = `<table class="lab-table"><thead><tr><th>#</th><th>X1 地貌</th><th>X2 地类</th><th>X3 降水</th><th>Y (有机碳)</th></tr></thead><tbody>
        ${rows.map((r, i) => `<tr><td>${r.id}</td><td>${r.x1}</td><td>${r.x2}</td><td>${r.x3}</td><td><input type="number" step="0.5" class="lab-num-input" data-idx="${i}" value="${r.y}" /></td></tr>`).join("")}
      </tbody></table>`;
      wrap.querySelectorAll("input.lab-num-input").forEach((inp) => {
        inp.addEventListener("input", (e) => {
          const v = parseFloat(e.target.value);
          if (!isNaN(v)) { rows[Number(e.target.dataset.idx)].y = v; renderResult(); }
        });
      });
    }

    container.querySelector("#gdTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".lab-subtab");
      if (!btn) return;
      container.querySelectorAll(".lab-subtab").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeTab = btn.dataset.tab;
      renderResult();
    });
    container.querySelector("#gdResetBtn").addEventListener("click", () => {
      rows = JSON.parse(JSON.stringify(baseRows));
      renderTable();
      renderResult();
    });
    renderTable();
    renderResult();
  }

  /* ==================== 9. 马尔可夫链区域演变预测工作台 ==================== */
  function renderMarkovLab(container) {
    const names = ["低收入区", "中低收入区", "中高收入区", "高收入区"];
    const baseP = [
      [0.74, 0.22, 0.04, 0.00],
      [0.10, 0.68, 0.19, 0.03],
      [0.02, 0.12, 0.69, 0.17],
      [0.00, 0.03, 0.11, 0.86],
    ];
    let P = JSON.parse(JSON.stringify(baseP));
    let initVec = [0.35, 0.30, 0.20, 0.15];

    container.innerHTML = `
      <div class="lab-shell">
        <div class="lab-formula">
          状态演变方程：S(t+1) = S(t) · P　｜　稳态分布满足 π · P = π　｜　平均滞留期数 E(Ti) = 1 / (1 − pii)
        </div>
        <div class="lab-workbench lab-workbench-wide">
          <div class="lab-col">
            <div class="lab-panel">
              <div class="lab-panel-title">4 阶状态转移概率矩阵 P（自动按行归一化）</div>
              <div id="mkMatrixWrap" style="overflow-x:auto;"></div>
              <div class="lab-field" style="margin-top:6px;">
                <span class="lab-field-row"><span>预测期数 T（步长）</span><strong id="mkTVal">15 期</strong></span>
                <input type="range" id="mkT" min="1" max="30" value="15" />
              </div>
              <div class="lab-actions-row">
                <button type="button" class="btn btn-ghost" id="mkResetBtn">恢复默认转移矩阵</button>
              </div>
            </div>

            <div class="lab-panel">
              <div class="lab-panel-title">第 T 期预测分布、收敛稳态分布与平均滞留期数</div>
              <div id="mkSummaryTable"></div>
            </div>
          </div>

          <div class="lab-col">
            <div class="lab-panel">
              <div class="lab-panel-title">区域收入等级多期动态演变曲线（实线：演变过程 ｜ 右侧虚线：长期稳态极限）</div>
              <div class="lab-canvas-wrap" style="border:none;padding:0;">
                <canvas id="mkCanvas" width="600" height="430" style="width:100%;height:auto;"></canvas>
                <div id="mkStatus" class="lab-status-bar"></div>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    const canvas = container.querySelector("#mkCanvas");
    const ctx = canvas.getContext("2d");

    function renderMatrix() {
      const wrap = container.querySelector("#mkMatrixWrap");
      wrap.innerHTML = `<table class="lab-table"><thead><tr><th>现态 \\ 次态</th>${names.map((n) => `<th>${n}</th>`).join("")}</tr></thead><tbody>
        ${P.map((row, i) => `<tr><th>${names[i]}</th>${row.map((v, j) => `<td><input type="number" step="0.02" min="0" max="1" class="lab-num-input" style="width:62px" data-i="${i}" data-j="${j}" value="${v.toFixed(2)}" /></td>`).join("")}</tr>`).join("")}
      </tbody></table>`;
      wrap.querySelectorAll("input.lab-num-input").forEach((inp) => {
        inp.addEventListener("change", (e) => {
          const val = Math.max(0, parseFloat(e.target.value) || 0);
          P[Number(e.target.dataset.i)][Number(e.target.dataset.j)] = val;
          update();
        });
      });
    }

    function update() {
      const T = Number(container.querySelector("#mkT").value);
      const normP = P.map((row) => {
        const s = row.reduce((a, b) => a + Math.max(0, b), 0) || 1;
        return row.map((v) => Math.max(0, v) / s);
      });

      const stepMul = (vec) => {
        const nxt = [0, 0, 0, 0];
        for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) nxt[j] += vec[i] * normP[i][j];
        return nxt;
      };

      const history = [initVec];
      let cur = initVec;
      for (let t = 0; t < T; t++) { cur = stepMul(cur); history.push(cur); }

      // 求稳态分布（幂迭代 200 步）
      let steady = [...initVec];
      for (let t = 0; t < 200; t++) steady = stepMul(steady);

      container.querySelector("#mkSummaryTable").innerHTML = `
        <table class="lab-table">
          <thead><tr><th>收入等级</th><th>初始 t=0</th><th>第 ${T} 期预测</th><th>稳态极限 π</th><th>平均滞留期数</th></tr></thead>
          <tbody>
            ${names.map((n, i) => {
              const pii = normP[i][i];
              const sojourn = pii < 0.999 ? (1 / (1 - pii)).toFixed(2) + " 期" : "吸收态";
              return `<tr><th>${n}</th><td>${(initVec[i] * 100).toFixed(1)}%</td><td><strong>${(cur[i] * 100).toFixed(1)}%</strong></td><td class="cell-best">${(steady[i] * 100).toFixed(1)}%</td><td>${sojourn}</td></tr>`;
            }).join("")}
          </tbody>
        </table>`;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const pad = { l: 46, r: 24, t: 24, b: 44 };
      const w = canvas.width - pad.l - pad.r, h = canvas.height - pad.t - pad.b;

      ctx.strokeStyle = "#e2e8f0"; ctx.lineWidth = 1;
      for (let g = 0; g <= 5; g++) {
        const y = pad.t + (h * g) / 5;
        ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + w, y); ctx.stroke();
        ctx.fillStyle = "#64748b"; ctx.font = "11px sans-serif"; ctx.textAlign = "right";
        ctx.fillText(`${100 - g * 20}%`, pad.l - 8, y + 4);
      }

      for (let s = 0; s < 4; s++) {
        // 稳态虚线
        const sy = pad.t + h * (1 - steady[s]);
        ctx.beginPath(); ctx.setLineDash([4, 4]);
        ctx.moveTo(pad.l, sy); ctx.lineTo(pad.l + w, sy);
        ctx.strokeStyle = COLORS[s] + "66"; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.setLineDash([]);

        // 演变折线
        ctx.beginPath();
        history.forEach((vec, t) => {
          const x = pad.l + (w * t) / Math.max(1, T);
          const y = pad.t + h * (1 - vec[s]);
          if (t === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = COLORS[s]; ctx.lineWidth = 2.6; ctx.stroke();
      }

      // 图例
      names.forEach((n, idx) => {
        const lx = pad.l + idx * 132;
        ctx.fillStyle = COLORS[idx];
        ctx.fillRect(lx, canvas.height - 20, 12, 8);
        ctx.fillStyle = "#334155"; ctx.font = "12px sans-serif"; ctx.textAlign = "left";
        ctx.fillText(n, lx + 17, canvas.height - 12);
      });

      const maxIdx = steady.indexOf(Math.max(...steady));
      container.querySelector("#mkStatus").textContent =
        `长期稳态主导类型：${names[maxIdx]}（占比 ${(steady[maxIdx] * 100).toFixed(1)}%） ｜ 对角线概率越高，该状态俱乐部趋同（滞留）效应越强`;
    }

    container.querySelector("#mkT").addEventListener("input", (e) => {
      container.querySelector("#mkTVal").textContent = `${e.target.value} 期`;
      update();
    });
    container.querySelector("#mkResetBtn").addEventListener("click", () => {
      P = JSON.parse(JSON.stringify(baseP));
      renderMatrix();
      update();
    });
    renderMatrix();
    update();
  }

  global.LabsPart2 = {
    regression: renderRegressionLab,
    interpolation: renderInterpolationLab,
    geodetector: renderGeoDetectorLab,
    markov: renderMarkovLab,
  };
})(window);
