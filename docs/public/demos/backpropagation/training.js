'use strict';

const maxRound = 40;
const learningRate = 0.1;
const methods = [
  { name: '除法反推', color: 'orange', dash: [6, 4], signal: (e, w) => e / w },
  { name: '乘法反传（L1）', color: 'accent', dash: [], signal: (e, w) => Math.sign(e) * w },
  { name: '乘法反传（L2）', color: 'purple', dash: [2, 4], signal: (e, w) => e * w },
];

function simulate(weights, signal) {
  let h = 2;
  const rounds = [];
  for (let round = 0; round <= maxRound; round++) {
    const outputs = weights.map(w => h * w);
    const errors = outputs.map(y => 1 - y);
    const loss = errors.reduce((sum, e) => sum + Math.abs(e), 0);
    rounds.push({ h, outputs, loss });
    // 输入固定为 1，隐藏状态的调整量等于可训练权重的调整量。
    h += learningRate * errors.reduce((sum, e, i) => sum + signal(e, weights[i]), 0);
  }
  return rounds;
}

const $ = id => document.getElementById(id);
const middleWeight = $('middle-weight');
const includeL2 = $('include-l2');
const roundInput = $('round');
const playButton = $('play');
const plot = $('loss-chart');
const colors = { orange: '#b55014', accent: '#255ed6', purple: '#704bb9' };
const cards = methods.map(method => {
  const card = $('result-card').content.firstElementChild.cloneNode(true);
  card.style.setProperty('--method', colors[method.color]);
  card.querySelector('.method').textContent = method.name;
  $('results').append(card);
  return card;
});
let trajectories;
let timer = null;

function drawChart(round, count) {
  if (typeof prepareDemoChart !== 'function' || typeof MathViz.chartAxes !== 'function') return;
  const { ctx, W, H } = prepareDemoChart(plot, 158);
  const bounds = { left: 38, right: W - 16, top: 12, bottom: H - 22 };
  const losses = trajectories.slice(0, count).flatMap(series => series.map(s => s.loss));
  const low = Math.floor((Math.min(...losses) - 0.02) * 20);
  const high = Math.ceil((Math.max(...losses) + 0.02) * 20);
  const yTicks = Array.from({ length: high - low + 1 }, (_, i) => (low + i) / 20);
  const { x, y } = MathViz.chartAxes(ctx, bounds, [0, 10, 20, 30, maxRound], yTicks, tick => tick.toFixed(2));

  ctx.strokeStyle = mathCanvasPalette().axis;
  ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.moveTo(x(round), bounds.top); ctx.lineTo(x(round), bounds.bottom); ctx.stroke();

  // 除法的虚线最后画，持平时它和 L1 的实线都能看见。
  for (let i = count - 1; i >= 0; i--) {
    const series = trajectories[i];
    ctx.strokeStyle = ctx.fillStyle = colors[methods[i].color];
    ctx.lineWidth = 2;
    ctx.setLineDash(methods[i].dash);
    ctx.beginPath();
    series.forEach((state, step) => {
      if (step === 0) ctx.moveTo(x(step), y(state.loss));
      else ctx.lineTo(x(step), y(state.loss));
    });
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x(round), y(series[round].loss), 3.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.setLineDash([]);
  ctx.lineWidth = 1;
}

function render() {
  const round = Number(roundInput.value);
  const count = includeL2.checked ? 3 : 2;
  $('round-number').textContent = `${round} / ${maxRound}`;
  $('next-round').disabled = round === maxRound;
  cards.forEach((card, i) => {
    card.hidden = i >= count;
    const state = trajectories[i][round];
    card.querySelector('.loss').textContent = state.loss.toFixed(6);
    card.querySelector('.state').textContent = `h = ${state.h.toFixed(6)}`;
    card.querySelector('.outputs').textContent = `预测 ${state.outputs.map(y => y.toFixed(3)).join(' / ')}`;
  });
  drawChart(round, count);
}

function stop() {
  clearInterval(timer);
  timer = null;
  playButton.textContent = '播放';
}

function setRound(round) {
  roundInput.value = round;
  render();
  if (round === maxRound) stop();
}

function recalculate() {
  stop();
  const weights = [0.3, Number(middleWeight.value), 0.4];
  trajectories = methods.map(method => simulate(weights, method.signal));
  render();
}

middleWeight.addEventListener('change', recalculate);
includeL2.addEventListener('change', render);
roundInput.addEventListener('input', () => { stop(); render(); });
$('reset-round').addEventListener('click', () => { stop(); setRound(0); });
$('next-round').addEventListener('click', () => { stop(); setRound(Number(roundInput.value) + 1); });
playButton.addEventListener('click', () => {
  if (timer !== null) { stop(); return; }
  if (Number(roundInput.value) === maxRound) setRound(0);
  playButton.textContent = '暂停';
  timer = setInterval(() => setRound(Number(roundInput.value) + 1), 300);
});
new ResizeObserver(render).observe(plot);
recalculate();
