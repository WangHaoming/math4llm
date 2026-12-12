const baseline = 2000;
const target = 10000;
const weightTenths = [3, 9, 4];
const maxBarChange = 180;
const slider = document.getElementById('hidden-state');
const stateValue = document.getElementById('state-value');
const presets = [...document.querySelectorAll('.presets button')];
const totalError = document.getElementById('total-error');
const deltaSum = document.getElementById('delta-sum');
const chartHolder = document.getElementById('error-chart');
const rowTemplate = document.getElementById('comparison-row');
const number = value => (value / target).toFixed(4).replace(/(\.\d{3})0$/, '$1');

function signed(value, format = number) {
  const sign = value < 0 ? '−' : value > 0 ? '+' : '';
  return sign + format(Math.abs(value));
}

const connections = weightTenths.map((weight, i) => {
  const row = rowTemplate.content.firstElementChild.cloneNode(true);
  const before = baseline * weight;
  row.querySelector('.connection-name').textContent = `输出 ${i + 1} · 权重 ${weight / 10}`;
  rowTemplate.before(row);
  return {
    weight,
    before,
    error: Math.abs(target - before),
    direction: Math.sign(target - before),
    prediction: row.querySelector('.prediction'),
    delta: row.querySelector('.delta'),
  };
});

const signal = connections.reduce((sum, item) => sum + item.direction * item.weight, 0);
const signalTerms = connections.map(item => `(${signed(item.direction, String)})×${item.weight / 10}`);
document.getElementById('weighted-signal').textContent =
  `${signalTerms.join(' + ')} = ${signed(signal / 10, String)}`;
document.getElementById('signal-direction').textContent = '合计为负，调小 h 会先降低总误差。';

let chart;
let changes = [];

function update() {
  // 滑块是千分位，权重是十分位；乘积按万分位存成整数。
  const current = Math.round(Number(slider.value) * 1000);
  let totalBefore = 0;
  let totalAfter = 0;
  stateValue.textContent = (current / 1000).toFixed(3).replace(/(\.\d{2})0$/, '$1');

  changes = connections.map(item => {
    const prediction = current * item.weight;
    const error = Math.abs(target - prediction);
    const change = error - item.error;
    totalBefore += item.error;
    totalAfter += error;
    item.prediction.textContent = `预测 ${number(item.before)} → ${number(prediction)}`;
    item.delta.textContent = signed(change);
    item.delta.classList.toggle('a', change > 0);
    item.delta.classList.toggle('sum', change < 0);
    return change;
  });

  const totalChange = totalAfter - totalBefore;
  const terms = changes.map((change, i) => {
    if (i === 0) return signed(change);
    return `${change < 0 ? '−' : '+'} ${number(Math.abs(change))}`;
  });
  totalError.textContent = `${number(totalBefore)} → ${number(totalAfter)}`;
  deltaSum.textContent = `${terms.join(' ')} = ${signed(totalChange)}`;
  deltaSum.classList.toggle('a', totalChange > 0);
  deltaSum.classList.toggle('sum', totalChange < 0);

  for (const button of presets) {
    button.setAttribute('aria-pressed', Number(button.value) === Number(slider.value));
  }
  if (chart) redraw();
}

slider.addEventListener('input', update);
for (const button of presets) {
  button.addEventListener('click', () => {
    slider.value = button.value;
    update();
  });
}
update();

function setup() {
  createCanvas(chartHolder.clientWidth, chartHolder.clientHeight).parent(chartHolder);
  chart = MathViz({ w: width, h: height, unit: 1 });
  noLoop();
  const observer = new ResizeObserver(() => {
    const w = chartHolder.clientWidth;
    const h = chartHolder.clientHeight;
    if (!w || !h || (w === width && h === height)) return;
    chart.resize(w, h);
    resizeCanvas(w, h);
  });
  observer.observe(chartHolder);
}

function draw() {
  clear();
  const center = chart.toScreen(chart.fromUnits(0, 0));
  stroke(demoPalette.axis);
  line(center.x, 4, center.x, height - 4);
  noStroke();
  const rowHeight = height / changes.length;
  const pixelsPerUnit = (width / 2 - 2) / maxBarChange;
  changes.forEach((change, i) => {
    if (change === 0) return;
    const barWidth = change * pixelsPerUnit;
    const y = (1 - i) * rowHeight;
    const end = chart.toScreen(chart.fromUnits(barWidth, y));
    fill(change < 0 ? demoPalette.green : demoPalette.red);
    rect(Math.min(center.x, end.x), end.y - 6, Math.abs(barWidth), 12, 3);
  });
}
