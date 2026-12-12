// 页面交互:六个步骤的按钮、图表与对照表。计算都在 core.js(全局 NN)里。
'use strict';

const { S, PX, OUT, HIDDEN, HP } = NN;
const D = NN.loadData(MNIST);
const FACTORY = NN.initModel(HP.seed, HIDDEN);      // 出厂状态:和第一章同一个种子
const TOTAL = NN.totalSteps(D.nTrain);              // 20 遍 × 187 批 = 3740 步

const $ = id => document.getElementById(id);
const pct = v => (v * 100).toFixed(1) + '%';
const tick = () => new Promise(r => setTimeout(r, 0));

// ── 全局状态 ────────────────────────────────────────────────────────────────
let model = NN.cloneModel(FACTORY);
let modelTag = '出厂状态：两层旋钮都是随机数';
let version = 0;                 // 模型每变一次 +1,用来缓存"全部 6000 张"的统计
let lam = 1;                     // 正规方程里的 λ
let busy = false;                // 有计算在跑时锁住按钮
let lossKind = 'mse';
let run = null;                  // 步骤 3 的一轮下山 {kind, next, steps, losses, refitAt}
let training = false;
let stepSignal = null;
const runs = [];                 // 步骤 6 的成绩对照表

const FAC_ACC = NN.evalAccuracy(FACTORY, D.testX, D.testLabels, D.nTest);
const FAC_MSE = NN.meanSquaredError(FACTORY, D.trainX, D.trainLabels, D.nTrain);

// ── 渲染工具 ────────────────────────────────────────────────────────────────
// 旧缓存或独立预览缺少公共脚本时，图表仍可用自己的画布尺寸绘制。
const chartPalette = typeof mathCanvasPalette === 'function' ? mathCanvasPalette()
  : typeof demoPalette !== 'undefined' ? demoPalette : {
    bg: '#ffffff', ink: '#191d20', muted: '#5e666e', grid: '#d7dce1', axis: '#68737e',
    accent: '#255ed6', red: '#c13542', green: '#147a46', yellow: '#906100',
  };

function prepareNNChart(canvas) {
  if (typeof mathCanvasPalette === 'function' && typeof prepareDemoChart === 'function') {
    return prepareDemoChart(canvas);
  }
  const { width: W, height: H } = canvas;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = chartPalette.bg;
  ctx.fillRect(0, 0, W, H);
  return { ctx, W, H };
}

// RdBu 色带(蓝=负 白=0 红=正),与第一章相同
const COLOR_STOPS = [
  [-1.0, [49, 54, 149]], [-0.5, [69, 117, 180]], [-0.25, [145, 191, 219]],
  [0.0, [247, 247, 247]],
  [0.25, [253, 174, 97]], [0.5, [215, 48, 39]], [1.0, [165, 0, 38]],
];
function valToRGB(v) {
  v = Math.max(-1, Math.min(1, v));
  for (let i = 0; i < COLOR_STOPS.length - 1; i++) {
    const [v0, c0] = COLOR_STOPS[i], [v1, c1] = COLOR_STOPS[i + 1];
    if (v >= v0 && v <= v1) {
      const t = (v - v0) / (v1 - v0);
      return c0.map((x, j) => Math.round(x + t * (c1[j] - x)));
    }
  }
  return COLOR_STOPS[COLOR_STOPS.length - 1][1];
}
function renderDigit(canvas, u8) {
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(S, S);
  for (let i = 0; i < PX; i++) {
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = u8[i];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}
// 任意矩阵画成热图:canvas 的像素尺寸 = cols × rows,每个数一格
function renderMatrix(canvas, getVal, rows, cols) {
  canvas.width = cols; canvas.height = rows;
  let m = 1e-12;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) m = Math.max(m, Math.abs(getVal(r, c)));
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(cols, rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const [R, G, B] = valToRGB(getVal(r, c) / m), o = (r * cols + c) * 4;
    img.data[o] = R; img.data[o + 1] = G; img.data[o + 2] = B; img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}
function dashedV(ctx, x, y1, y2, col, w = 2) {
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash([4, 3]);
  ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y2); ctx.stroke(); ctx.restore();
}
function niceStep(span) { return span > 12 ? 4 : span > 6 ? 2 : span > 3 ? 1 : 0.5; }

// 十个分数的柱状图。mode = 'score':柱 = 分数 z,空心框 = 目标,红虚线 = 残差;
// mode = 'signal':柱 = 输出层收到的调整信号(正 = 往下压,负 = 往上推)
function drawTenBars(cvs, vals, label, mode) {
  const { ctx, W, H } = prepareNNChart(cvs);
  const P = { top: 14, right: 10, bottom: mode === 'score' ? 44 : 30, left: 38 };
  const target = k => (k === label ? 1 : 0);
  let lo, hi;
  if (mode === 'score') {
    lo = Math.min(-0.4, ...vals); hi = Math.max(1.4, ...vals);
    lo = Math.max(lo, -6); hi = Math.min(hi, 8);
  } else {
    const m = Math.max(0.6, ...vals.map(Math.abs));
    lo = -m * 1.1; hi = m * 1.1;
  }
  const toY = v => P.top + (hi - Math.max(lo, Math.min(hi, v))) / (hi - lo) * (H - P.top - P.bottom);
  // 网格与刻度
  const st = niceStep(hi - lo);
  ctx.font = '10px monospace'; ctx.textAlign = 'right';
  for (let v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) {
    const y = toY(v);
    ctx.strokeStyle = Math.abs(v) < 1e-9 ? chartPalette.axis : chartPalette.grid; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(P.left, y); ctx.lineTo(W - P.right, y); ctx.stroke();
    ctx.fillStyle = chartPalette.muted; ctx.fillText(+v.toFixed(1), P.left - 5, y + 3);
  }
  const sw = (W - P.left - P.right) / OUT, bw = Math.min(26, sw * 0.4);
  const y0 = toY(0);
  for (let k = 0; k < OUT; k++) {
    const cx = P.left + sw * (k + 0.5), v = vals[k];
    if (mode === 'score') {
      // 目标:正确那格画一个高 1 的空心框
      if (k === label) {
        ctx.strokeStyle = chartPalette.ink; ctx.lineWidth = 1.5;
        ctx.strokeRect(cx - bw / 2 - 4, toY(1), bw + 8, y0 - toY(1));
      }
      ctx.fillStyle = k === label ? chartPalette.green : chartPalette.accent;
      ctx.fillRect(cx - bw / 2, Math.min(y0, toY(v)), bw, Math.abs(toY(v) - y0) || 1);
      const t = target(k), e = v - t;
      dashedV(ctx, cx + bw / 2 + 6, toY(v), toY(t), chartPalette.red);
      ctx.textAlign = 'center';
      ctx.fillStyle = chartPalette.yellow; ctx.font = '11px monospace';
      ctx.fillText((e * e).toFixed(2), cx, H - P.bottom + 16, sw - 2);
      if (v > hi || v < lo) { ctx.fillStyle = chartPalette.ink; ctx.fillText((v > hi ? '↑' : '↓') + v.toFixed(1), cx, v > hi ? P.top + 10 : H - P.bottom - 4, sw - 2); }
    } else {
      ctx.fillStyle = v > 0 ? chartPalette.red : chartPalette.green;
      ctx.fillRect(cx - bw / 2, Math.min(y0, toY(v)), bw, Math.abs(toY(v) - y0) || 1);
      ctx.textAlign = 'center'; ctx.font = '10px monospace'; ctx.fillStyle = chartPalette.muted;
      ctx.fillText(v.toFixed(2), cx, v > 0 ? toY(v) - 4 : toY(v) + 12, sw - 2);
    }
    ctx.textAlign = 'center'; ctx.font = '13px monospace';
    ctx.fillStyle = k === label ? chartPalette.green : chartPalette.ink;
    ctx.fillText(String(k), cx, H - 8);
  }
  if (mode === 'score') {
    ctx.textAlign = 'left'; ctx.font = '10px sans-serif'; ctx.fillStyle = chartPalette.yellow;
    ctx.fillText('e²', 4, H - P.bottom + 16);
  }
}

// ── 模型变化:刷新所有依赖它的显示 ─────────────────────────────────────────────
function setModel(m, tag) {
  model = m; modelTag = tag; version++;
  renderStep1();
  renderTooRight();
}
const cache = {};
function cached(key, fn) {
  if (cache[key] && cache[key].v === version) return cache[key].val;
  const val = fn();
  cache[key] = { v: version, val };
  return val;
}
const trainMSE = () => cached('mse', () => NN.meanSquaredError(model, D.trainX, D.trainLabels, D.nTrain));
const testAcc = () => cached('acc', () => NN.evalAccuracy(model, D.testX, D.testLabels, D.nTest));

function addRun(r) { runs.push(r); renderRuns(); }
function renderRuns() {
  const best = Math.max(...runs.map(r => r.acc));
  $('runs-table').innerHTML =
    '<tr><th>#</th><th>第一层</th><th>投票层</th><th>下山步数</th><th>λ</th><th>考试成绩</th></tr>' +
    runs.map((r, i) => `<tr class="${r.acc === best ? 'best' : ''}"><td>${i + 1}</td><td>${r.layer1}</td>` +
      `<td>${r.head}</td><td class="num">${r.steps}</td><td class="num">${r.lam}</td>` +
      `<td class="num acc">${pct(r.acc)}</td></tr>`).join('');
}

const LOCKABLE = ['btn-solve', 'btn-width', 'btn-step', 'btn-train', 'btn-reset'];
function setBusy(on) {
  busy = on;
  for (const id of LOCKABLE) $(id).disabled = on;
  document.querySelectorAll('#seg-lam button, #seg-width button, #seg-loss button').forEach(b => { b.disabled = on; });
  if (!on && run && run.done) $('btn-train').disabled = true;
  updateRefitButton();
}

// ── 步骤 1:一张卡片的 10 个残差 ──────────────────────────────────────────────
const s1Rng = NN.mulberry32(7);
let s1Idx = 0;
function renderStep1(lite = false) {
  renderDigit($('s1-digit'), D.trainImages.subarray(s1Idx * PX, (s1Idx + 1) * PX));
  const { z, pred } = NN.predictOne(model, D.trainX, s1Idx);
  const y = D.trainLabels[s1Idx];
  $('s1-label').innerHTML = `这是 <b>${y}</b><br>它猜 ${pred} ` +
    (pred === y ? '<span style="color:var(--green)">✓</span>' : '<span style="color:var(--red)">✗</span>');
  drawTenBars($('s1-chart'), Array.from(z), y, 'score');
  let sse = 0;
  for (let k = 0; k < OUT; k++) sse += (z[k] - (k === y ? 1 : 0)) ** 2;
  const all = lite ? '<span class="note">下山中…</span>' : `<span class="mono">${trainMSE().toFixed(3)}</span>`;
  $('s1-readout').innerHTML =
    `这张卡片的平方误差 Σe² = <span class="big mono" style="color:var(--yellow)">${sse.toFixed(3)}</span>` +
    `　·　全部 6000 张卡片的平均 = ${all}` +
    `<br><span class="note">当前网络</span><span class="tag-model">${modelTag}</span>`;
}
$('btn-s1-next').addEventListener('click', () => { s1Idx = Math.floor(s1Rng() * D.nTrain); renderStep1(training); });

// ── 正规方程(分片累加,大矩阵时页面不卡)──────────────────────────────────────
async function solveAsync(m, lamV, onProgress) {
  const eq = NN.newNormalEq(m);
  const d = eq.d, perCard = PX * (m.H || 0) + d * d / 2 + d;
  const chunk = Math.max(100, Math.floor(3e7 / perCard));
  for (let s = 0; s < D.nTrain; s += chunk) {
    NN.accumulate(eq, m, D.trainX, D.trainLabels, s, Math.min(D.nTrain, s + chunk));
    if (onProgress) onProgress(eq.n / D.nTrain);
    await tick();
  }
  return Object.assign(NN.solve(eq, lamV), { eq });
}
const sym = (eq, r, c) => (r <= c ? eq.G[r * eq.d + c] : eq.G[c * eq.d + r]);

// ── 步骤 2:第一层随机,投票层一步算出 ──────────────────────────────────────
function bindSeg(id, onPick) {
  $(id).addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    $(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    onPick(b.dataset.v);
  });
}
bindSeg('seg-lam', v => { lam = +v; });

async function doSolve() {
  if (busy) return;
  setBusy(true);
  const btn = $('btn-solve'), label = btn.textContent;
  const t0 = performance.now();
  const m = NN.cloneModel(FACTORY);
  const r = await solveAsync(m, lam, p => { btn.textContent = `累加 HᵀH… ${Math.round(p * 100)}%`; });
  const ms = Math.round(performance.now() - t0);
  btn.textContent = label;
  const msg = $('s2-msg');
  if (!r.W2) {
    msg.className = 'msg warn show';
    msg.textContent = `λ = 0 时 HᵀH 不可逆，解不出唯一答案。把 λ 换成 1 再试。`;
    setBusy(false); return;
  }
  m.W2 = r.W2;
  setModel(m, `第一层随机 + 投票层用正规方程算出（λ = ${lam}）`);
  resetRun(false);                                  // 步骤 3 的下山记录作废(模型已换)
  $('equation').style.display = '';
  renderMatrix($('mat-g'), (a, b) => sym(r.eq, a, b), 64, 64);
  renderMatrix($('mat-w'), (a, b) => m.W2[a * OUT + b], 64, OUT);
  renderMatrix($('mat-r'), (a, b) => r.eq.R[a * OUT + b], 64, OUT);
  const acc = testAcc();
  msg.className = 'msg ok show';
  msg.innerHTML = `用时 <b>${ms} 毫秒</b>，下山 <b>0 步</b>，解了 10 个 64 元一次方程组。` +
    `考试成绩从出厂时的 ${pct(FAC_ACC)} 升到 <b>${pct(acc)}</b>（第一章下山 3740 步后约 95%）。` +
    `平均平方误差从 ${FAC_MSE.toFixed(2)} 降到 ${trainMSE().toFixed(3)}——第一层随机时，投票层再怎么调也低不过这个数。` +
    `往上翻到步骤 1，看看残差变成了什么样。`;
  addRun({ layer1: '随机 64（出厂状态）', head: '正规方程', steps: 0, lam, acc });
  setBusy(false);
}
$('btn-solve').addEventListener('click', doSolve);

// 进阶实验:换一个第一层
let width = 64;
bindSeg('seg-width', v => { width = +v; });
let pixelMean = null;
function renderZeroMap(eq) {
  if (!pixelMean) {
    pixelMean = new Float64Array(PX);
    for (let s = 0; s < D.nTrain; s++) for (let i = 0; i < PX; i++) pixelMean[i] += D.trainX[s * PX + i] / D.nTrain;
  }
  const cvs = $('zero-canvas'), ctx = cvs.getContext('2d'), img = ctx.createImageData(S, S);
  let m = 1e-9;
  for (const v of pixelMean) m = Math.max(m, v);
  for (let i = 0; i < PX; i++) {
    const zero = eq.G[i * PX + i] === 0, g = Math.round(40 + 160 * pixelMean[i] / m);
    const [R, G, B] = zero ? [248, 81, 73] : [g, g, g];
    img.data[i * 4] = R; img.data[i * 4 + 1] = G; img.data[i * 4 + 2] = B; img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  $('zero-map').classList.add('show');
}
async function doWidth() {
  if (busy) return;
  setBusy(true);
  const H = width, prog = $('width-progress');
  const name = H ? `随机 ${H}` : '没有隐藏层（像素直接投票）';
  const m = H === HIDDEN ? NN.cloneModel(FACTORY) : NN.initModel(HP.seed, H);
  const t0 = performance.now();
  const r = await solveAsync(m, lam, p => { prog.textContent = `累加 HᵀH… ${Math.round(p * 100)}%`; });
  const ms = Math.round(performance.now() - t0);
  prog.textContent = '';
  const msg = $('width-msg');
  if (H === 0) renderZeroMap(r.eq); else $('zero-map').classList.remove('show');
  if (!r.W2) {
    msg.className = 'msg warn show';
    msg.innerHTML = `λ = 0：HᵀH 不可逆，解不出来。有 <b>${r.zeroCols} 个像素</b>在 6000 张卡片里一次墨迹都没有（下图红格），` +
      `它们的旋钮取什么值，预测都一样——正规方程有无穷多组解。这就是最小二乘一章 6.4 节"x 全相同、XᵀX 不可逆"的同一件事。把 λ 换成 1 再算。`;
    setBusy(false); return;
  }
  m.W2 = r.W2;
  const acc = NN.evalAccuracy(m, D.testX, D.testLabels, D.nTest);
  const tr = NN.evalAccuracy(m, D.trainX, D.trainLabels, D.nTrain);
  msg.className = 'msg ok show';
  msg.innerHTML = `${name}：用时 ${ms} 毫秒，训练集 ${pct(tr)}，考试 <b>${pct(acc)}</b>。` +
    (H === 0 && r.zeroCols ? `有 ${r.zeroCols} 个像素从没出现过墨迹，λ = ${lam} 把它们的旋钮定成了 0。` : '') +
    (H > HIDDEN ? `第一层旋钮 ${(PX * H).toLocaleString()} 个，是第一章的 ${(H / HIDDEN).toFixed(0)} 倍——随机模板靠数量来凑。` : '');
  addRun({ layer1: H ? `随机 ${H}` : '没有（像素直接投票）', head: '正规方程', steps: 0, lam, acc });
  setBusy(false);
}
$('btn-width').addEventListener('click', doWidth);

// ── 步骤 3:整网下山 ─────────────────────────────────────────────────────────
const KIND_NAME = { mse: '平方误差', ce: '交叉熵' };
bindSeg('seg-loss', v => { lossKind = v; resetRun(true); });

const weightCanvases = [];
for (let j = 0; j < HIDDEN; j++) {
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  $('weight-grid').appendChild(c); weightCanvases.push(c);
}
function renderWeightGrid() {
  const W1 = model.W1, H = model.H;
  for (let j = 0; j < HIDDEN; j++) renderMatrix(weightCanvases[j], (r, c) => W1[(r * S + c) * H + j], S, S);
}

function drawLossChart() {
  const { ctx, W, H } = prepareNNChart($('loss-chart'));
  const P = { top: 14, right: 16, bottom: 26, left: 46 };
  const L = run ? run.losses : [];
  if (!L.length) {
    ctx.fillStyle = chartPalette.muted; ctx.font = '13px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('点「下山一步」，查看犯错程度', W / 2, H / 2, W - 24);
    $('stat-loss').textContent = '';
    return;
  }
  const xMin = L[0].step, xMax = L[L.length - 1].step;
  let yMin = Infinity, yMax = -Infinity;
  for (const d of L) { yMin = Math.min(yMin, d.loss); yMax = Math.max(yMax, d.loss); }
  yMin = Math.max(0, yMin * 0.9); yMax *= 1.05;
  const toX = s => P.left + (s - xMin) / (xMax - xMin + 1e-9) * (W - P.left - P.right);
  const toY = l => H - P.bottom - (l - yMin) / (yMax - yMin + 1e-9) * (H - P.top - P.bottom);
  ctx.font = '10px monospace'; ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
    const y = P.top + i * (H - P.top - P.bottom) / 4;
    ctx.strokeStyle = chartPalette.grid; ctx.beginPath(); ctx.moveTo(P.left, y); ctx.lineTo(W - P.right, y); ctx.stroke();
    ctx.fillStyle = chartPalette.muted; ctx.fillText((yMax - i * (yMax - yMin) / 4).toFixed(2), P.left - 6, y + 3);
  }
  ctx.font = '11px sans-serif'; ctx.textAlign = 'center';
  if (xMin !== xMax) ctx.fillText('刚开始', toX(xMin), H - 8);
  ctx.fillText(`第 ${xMax} 步`, Math.min(toX(xMax), W - 32), H - 8);
  const col = run.kind === 'mse' ? chartPalette.green : chartPalette.accent;
  ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath();
  L.forEach((d, i) => { const x = toX(d.step), y = toY(d.loss); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  ctx.stroke();
  const last = L[L.length - 1];
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(toX(last.step), toY(last.loss), 3, 0, Math.PI * 2); ctx.fill();
  $('stat-loss').innerHTML = `——${KIND_NAME[run.kind]}，当前 <b style="color:${col}">${last.loss.toFixed(3)}</b>`;
}
function updateStats() {
  $('stat-steps').textContent = run ? run.steps : '0';
  $('stat-acc').textContent = run && run.steps ? pct(testAcc()) : '--';
}
function trainIdleText() { return `▶ 下山 ${TOTAL} 步（几秒钟）`; }

// 新开一轮:回到出厂状态。showFactory = false 时只清下山记录、不动当前模型
function resetRun(showFactory) {
  if (training) return;
  run = null;
  const btn = $('btn-train');
  btn.textContent = trainIdleText(); btn.classList.remove('done'); btn.disabled = busy;
  $('stepbox').classList.remove('show');
  $('s3-msg').classList.remove('show');
  if (showFactory) setModel(NN.cloneModel(FACTORY), '出厂状态：两层旋钮都是随机数');
  renderWeightGrid(); drawLossChart(); updateStats(); updateRefitButton();
}
function ensureRun() {
  if (run) return;
  setModel(NN.cloneModel(FACTORY), '出厂状态：两层旋钮都是随机数');
  run = { kind: lossKind, next: NN.makeBatcher(D.nTrain), steps: 0, losses: [], refitAt: -1, done: false };
}
const trainTag = () => `${KIND_NAME[run.kind]}下山 ${run.steps} 步`;

function stepOnce() {
  if (busy || training) return;
  ensureRun();
  const idxs = run.next(), first = idxs[0], y = D.trainLabels[first];
  const { loss, dz0 } = NN.trainStep(model, D.trainX, D.trainLabels, idxs, run.kind);
  run.steps++;
  run.losses.push({ step: run.steps, loss });
  renderDigit($('step-digit'), D.trainImages.subarray(first * PX, (first + 1) * PX));
  $('step-label').innerHTML = `这一批第 1 张<br>这是 ${y}`;
  stepSignal = { values: dz0, label: y };
  $('stepbox').classList.add('show');
  drawTenBars($('step-chart'), stepSignal.values, stepSignal.label, 'signal');
  $('step-cap').innerHTML = run.kind === 'mse'
    ? '这张卡片给输出层的调整信号 <b class="l2">2(z − y)</b>：就是残差的两倍。红 = 这个分数太高、往下压；绿 = 太低、往上推。'
    : '交叉熵的调整信号 <b class="ce">p − y</b>：把分数换成把握 p 之后的"残差"。红 = 往下压；绿 = 往上推。';
  setModel(model, trainTag());
  renderWeightGrid(); drawLossChart(); updateStats(); updateRefitButton();
}

function startTraining() {
  if (busy || training) return;
  ensureRun();
  training = true;
  setBusy(true);
  $('btn-train').disabled = true;
  $('stepbox').classList.remove('show');
  const CHUNK = 20;
  let acc = 0, n = 0;
  function chunk() {
    for (let i = 0; i < CHUNK && run.steps < TOTAL; i++) {
      acc += NN.trainStep(model, D.trainX, D.trainLabels, run.next(), run.kind).loss;
      n++; run.steps++;
    }
    run.losses.push({ step: run.steps, loss: acc / n });   // 20 步平均,曲线更平滑
    acc = 0; n = 0;
    version++;
    drawLossChart();
    $('stat-steps').textContent = run.steps;
    if (run.steps % 200 < CHUNK) { renderWeightGrid(); $('stat-acc').textContent = pct(testAcc()); renderStep1(true); }
    if (run.steps < TOTAL) { setTimeout(chunk, 0); return; }
    training = false;
    run.done = true;
    setModel(model, trainTag());
    renderWeightGrid(); updateStats();
    const a = testAcc();
    addRun({ layer1: `${KIND_NAME[run.kind]}下山`, head: `${KIND_NAME[run.kind]}下山`, steps: run.steps, lam: '—', acc: a });
    setBusy(false);
    const btn = $('btn-train');
    btn.textContent = `下山完成 ✓ 考试 ${pct(a)}`; btn.classList.add('done'); btn.disabled = true;
    const msg = $('s3-msg');
    msg.innerHTML = run.kind === 'mse'
      ? `✓ 用平方误差下山 ${TOTAL} 步，考试 ${pct(a)}。模板一样长出了笔画，但成绩比第一章的交叉熵低一些——` +
        `原因在步骤 5。可以切到「交叉熵」再下一次山对比，或者去步骤 4 查一查下山的终点。`
      : `✓ 交叉熵下山 ${TOTAL} 步，考试 ${pct(a)}——这就是第一章的原样训练。去步骤 4 用正规方程重算投票层，看看会怎样。`;
    msg.classList.add('show');
  }
  setTimeout(chunk, 0);
}
$('btn-step').addEventListener('click', stepOnce);
$('btn-train').addEventListener('click', startTraining);
$('btn-reset').addEventListener('click', () => { if (!busy) resetRun(true); });

// ── 步骤 4:下山的终点 vs 正规方程算出的碗底 ─────────────────────────────────
function updateRefitButton() {
  const ok = !busy && !training && run && run.steps > 0 && run.steps !== run.refitAt;
  $('btn-refit').disabled = !ok;
  $('refit-hint').textContent = !run || !run.steps ? '先在步骤 3 下山' : (run.steps === run.refitAt ? '已重算；继续下山后可再算' : '');
}
async function doRefit() {
  if (busy || !run || !run.steps) return;
  setBusy(true);
  const btn = $('btn-refit'), label = btn.textContent;
  const sgd = NN.cloneModel(model), kind = run.kind, steps = run.steps;
  const sgdAcc = testAcc(), sgdMse = trainMSE();
  const ls = NN.cloneModel(model);
  const r = await solveAsync(ls, 1, p => { btn.textContent = `累加 HᵀH… ${Math.round(p * 100)}%`; });
  btn.textContent = label;
  ls.W2 = r.W2;
  run.refitAt = run.steps;
  setModel(ls, `${KIND_NAME[kind]}下山 ${steps} 步 + 投票层改用正规方程`);
  const lsAcc = testAcc(), lsMse = trainMSE();
  $('refit-out').style.display = '';
  $('refit-table').innerHTML =
    `<tr><th></th><th>下山得到的投票层</th><th>正规方程算出的投票层</th></tr>` +
    `<tr><td>平均平方误差（6000 张）</td><td class="num">${sgdMse.toFixed(3)}</td><td class="num">${lsMse.toFixed(3)}</td></tr>` +
    `<tr><td>考试成绩</td><td class="num">${pct(sgdAcc)}</td><td class="num">${pct(lsAcc)}</td></tr>`;
  renderMatrix($('head-sgd'), (a, b) => sgd.W2[a * OUT + b], HIDDEN, OUT);
  renderMatrix($('head-ls'), (a, b) => ls.W2[a * OUT + b], HIDDEN, OUT);
  const msg = $('refit-msg');
  if (kind === 'mse') {
    msg.className = 'msg ok show';
    msg.innerHTML = `平方误差下山 ${steps} 步后，投票层的平均平方误差是 ${sgdMse.toFixed(3)}；` +
      `正规方程算出的碗底是 <b>${lsMse.toFixed(3)}</b>，只再低 ${pct(1 - lsMse / sgdMse)}。` +
      `下山一直在朝这只碗的碗底走，正规方程一步就落到了底；考试成绩 ${pct(sgdAcc)} → ${pct(lsAcc)}，几乎没变。` +
      `（两张 W₂ 热图并不完全一样：这只碗的底很平，沿某些方向挪一大段，高度几乎不变。）`;
  } else {
    msg.className = 'msg warn show';
    msg.innerHTML = `交叉熵下山得到的投票层，按平方误差算是 ${sgdMse.toFixed(1)}——交叉熵只管把正确那格推得比别人高，` +
      `分数早就远离"正确 = 1、其余 = 0"了。换成正规方程后平方误差降到 ${lsMse.toFixed(3)}，考试成绩却从 ${pct(sgdAcc)} 变成 <b>${pct(lsAcc)}</b>。` +
      `两种犯错程度是两只不同的碗：正规方程找的是平方误差的碗底，不是交叉熵的。`;
  }
  addRun({ layer1: `${KIND_NAME[kind]}下山`, head: '正规方程重算', steps, lam: 1, acc: lsAcc });
  setBusy(false);
}
$('btn-refit').addEventListener('click', doRefit);

// ── 步骤 5:罚分与推力 ───────────────────────────────────────────────────────
// 其余 9 个分数都是 0,只动正确那格的分数 z
const ceP = z => Math.exp(z) / (Math.exp(z) + 9);
const PEN = { mse: z => (z - 1) ** 2, ce: z => Math.log(Math.exp(z) + 9) - z };
const PUSH = { mse: z => -2 * (z - 1), ce: z => 1 - ceP(z) };
const ZR = [-2, 5];
// shadeNote:给 z > 1 的区域铺一层浅红底并写上说明(推力图用)
function drawCurves(cvs, fns, yr, z, shadeNote) {
  const { ctx, W, H } = prepareNNChart(cvs);
  const P = { top: 12, right: 12, bottom: 26, left: 36 };
  const toX = v => P.left + (v - ZR[0]) / (ZR[1] - ZR[0]) * (W - P.left - P.right);
  const toY = v => P.top + (yr[1] - v) / (yr[1] - yr[0]) * (H - P.top - P.bottom);
  if (shadeNote) {
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = chartPalette.red;
    ctx.fillRect(toX(1), P.top, W - P.right - toX(1), H - P.top - P.bottom);
    ctx.restore();
    ctx.fillStyle = chartPalette.red; ctx.font = '11px sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(shadeNote, W - P.right - 6, H - P.bottom - 8, W - P.left - P.right - 12);
  }
  ctx.font = '10px monospace';
  const st = niceStep(yr[1] - yr[0]);
  for (let v = Math.ceil(yr[0] / st) * st; v <= yr[1] + 1e-9; v += st) {
    ctx.strokeStyle = Math.abs(v) < 1e-9 ? chartPalette.axis : chartPalette.grid;
    ctx.beginPath(); ctx.moveTo(P.left, toY(v)); ctx.lineTo(W - P.right, toY(v)); ctx.stroke();
    ctx.fillStyle = chartPalette.muted; ctx.textAlign = 'right'; ctx.fillText(+v.toFixed(1), P.left - 5, toY(v) + 3);
  }
  ctx.textAlign = 'center';
  for (let v = ZR[0]; v <= ZR[1]; v++) ctx.fillText(v, toX(v), H - 8);
  dashedV(ctx, toX(1), P.top, H - P.bottom, chartPalette.muted, 1);
  ctx.fillStyle = chartPalette.muted; ctx.textAlign = 'left'; ctx.fillText('目标 1', toX(1) + 4, P.top + 10);
  ctx.save();
  ctx.beginPath(); ctx.rect(P.left, P.top, W - P.left - P.right, H - P.top - P.bottom); ctx.clip();
  for (const [fn, col] of fns) {
    ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.beginPath();
    for (let i = 0; i <= 200; i++) {
      const v = ZR[0] + (ZR[1] - ZR[0]) * i / 200;
      i ? ctx.lineTo(toX(v), toY(fn(v))) : ctx.moveTo(toX(v), toY(fn(v)));
    }
    ctx.stroke();
  }
  ctx.restore();
  dashedV(ctx, toX(z), P.top, H - P.bottom, chartPalette.yellow, 1.5);
  for (const [fn, col] of fns) {
    const v = fn(z);
    if (v < yr[0] || v > yr[1]) continue;
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(toX(z), toY(v), 5, 0, Math.PI * 2); ctx.fill();
  }
}
function renderPenalty() {
  const z = +$('z-slider').value;
  $('z-val').textContent = z.toFixed(2);
  drawCurves($('pen-chart'), [[PEN.mse, chartPalette.green], [PEN.ce, chartPalette.accent]], [0, 10], z);
  drawCurves($('push-chart'), [[PUSH.mse, chartPalette.green], [PUSH.ce, chartPalette.accent]], [-8.5, 6.5], z, 'z > 1：答对了，平方误差还在往下按');
  const pm = PUSH.mse(z), pc = PUSH.ce(z);
  const dir = v => (Math.abs(v) < 0.005 ? '不动' : v > 0 ? `往上推 ${v.toFixed(2)}` : `往下按 ${(-v).toFixed(2)}`);
  let say;
  if (z > 1.02) say = `正确那格的分数已经比目标 1 还高——这张卡早就答对了，<b class="l2">平方误差却在往下按</b>：它要的是"恰好等于 1"。交叉熵仍在轻轻往上推（把握 ${pct(ceP(z))}），从不因为"太对"而罚。`;
  else if (z >= 0.98) say = '正好等于目标：平方误差不罚也不推；交叉熵还嫌把握不够，继续往上推。';
  else say = '分数低于目标，两种犯错程度都往上推。平方误差离得越远推得越猛，交叉熵的推力最多是 1。';
  $('pen-readout').innerHTML =
    `<span class="mono"><b class="l2">平方误差</b> 罚分 ${PEN.mse(z).toFixed(2)}，${dir(pm)}　·　` +
    `<b class="ce">交叉熵</b> 罚分 ${PEN.ce(z).toFixed(2)}，${dir(pc)}</span><br>${say}`;
}
$('z-slider').addEventListener('input', renderPenalty);

// 训练好的平方误差网络里,有多少张卡片"答对了还在挨罚"
function renderTooRight() {
  const el = $('too-right');
  if (training || !run || run.kind !== 'mse' || !run.done) {
    el.innerHTML = '<span class="note">在步骤 3 用平方误差下完 3740 步后，这里会统计：训练好的网络里，有多少张卡片"答对了还在挨罚"。</span>';
    return;
  }
  const { right, over } = cached('tooright', () => {
    let right = 0, over = 0;
    for (let s = 0; s < D.nTrain; s++) {
      const { z, pred } = NN.predictOne(model, D.trainX, s);
      if (pred === D.trainLabels[s]) { right++; if (z[pred] > 1) over++; }
    }
    return { right, over };
  });
  el.innerHTML = `当前网络（${modelTag}）在 6000 张训练卡片里答对 <b>${right}</b> 张，` +
    `其中 <b style="color:var(--yellow)">${over} 张（${pct(over / right)}）</b>正确那格的分数已经超过 1——` +
    `它们答对了，却还在被往下按。下山的力气有一部分花在了这些"太对"的卡片上。`;
}

// ── 启动 ────────────────────────────────────────────────────────────────────
addRun({ layer1: '随机（出厂状态）', head: '随机（出厂状态）', steps: 0, lam: '—', acc: FAC_ACC });
$('btn-train').textContent = trainIdleText();
renderWeightGrid();
renderStep1();
drawLossChart();
updateStats();
updateRefitButton();
renderPenalty();
renderTooRight();
window.addEventListener('resize', () => {
  renderStep1(training); drawLossChart(); renderPenalty();
  if (stepSignal && $('stepbox').classList.contains('show')) {
    drawTenBars($('step-chart'), stepSignal.values, stepSignal.label, 'signal');
  }
});
