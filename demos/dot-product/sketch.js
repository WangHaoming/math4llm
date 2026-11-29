let viz;
const COL = {};
let proofT = 0;
let fitScaleExample = false;

const EXAMPLES = {
  'example-sign': { a: [1, 0], b: [2, 0] },
  'example-base': { a: [2, 1], b: [3, 4] },
  'example-double': { a: [2, 1], b: [6, 8] },
};

function holderSize() {
  const el = document.getElementById('canvas-holder');
  return { w: Math.max(1, el.clientWidth), h: Math.max(1, el.clientHeight) };
}

function gridUnit(w, h) {
  const extent = fitScaleExample ? 10 : 5;
  return Math.max(1, Math.min(40, (Math.min(w, h) / 2 - 24) / extent));
}

function placeVectors(w, h, a, b) {
  viz = MathViz({ w, h, unit: gridUnit(w, h) });
  viz.addHandle('a', a[0], a[1], COL.a);
  viz.addHandle('b', b[0], b[1], COL.b);
}

function setup() {
  const { w, h } = holderSize();
  const canvas = createCanvas(w, h);
  canvas.parent('canvas-holder');
  canvas.elt.addEventListener('touchcancel', mouseReleased);
  COL.a = color(255, 107, 107);
  COL.b = color(77, 171, 247);
  COL.sum = color(81, 207, 102);
  COL.proj = color(255, 212, 59);
  COL.white = color(255);
  placeVectors(w, h, [3, 1], [1, -2]);

  for (const [id, example] of Object.entries(EXAMPLES)) {
    document.getElementById(id).addEventListener('click', () => {
      fitScaleExample = id !== 'example-sign';
      placeVectors(width, height, example.a, example.b);
      document.getElementById('showProj').checked = true;
      document.getElementById('showSum').checked = false;
      document.getElementById('showProof').checked = false;
      proofT = 0;
    });
  }

  new ResizeObserver(() => {
    const { w, h } = holderSize();
    if (w === width && h === height) return;
    resizeCanvas(w, h, true);
    if (viz.unit === gridUnit(w, h)) {
      viz.resize(w, h);
    } else {
      const a = viz.units('a'), b = viz.units('b');
      placeVectors(w, h, [a.x, a.y], [b.x, b.y]);
    }
  }).observe(document.getElementById('canvas-holder'));
}

function draw() {
  background(15, 17, 23);
  viz.drawGrid();
  viz.drawTicks(undefined, Math.ceil(24 / viz.unit));

  const origin = createVector(0, 0);
  const a = viz.handle('a'), b = viz.handle('b');
  const aUnits = viz.toUnits(a), bUnits = viz.toUnits(b);
  const measures = measure(aUnits, bUnits);
  const showProof = checked('showProof');
  const showSum = checked('showSum');
  const showProjection = checked('showProj') && measures.projection !== null;

  if (measures.lengthB === 0) {
    proofT = 0;
  } else {
    proofT = Math.max(0, Math.min(1, proofT + (showProof ? 0.035 : -0.07)));
  }

  if (proofT > 0) {
    drawRotation(origin, a, b, measures, showProjection);
  } else {
    if (showSum) {
      const sum = p5.Vector.add(a, b);
      viz.dashedLine(a, sum, COL.sum, 90);
      viz.dashedLine(b, sum, COL.sum, 90);
      drawVector(origin, sum, COL.sum);
    }
    if (showProjection) {
      const extension = b.copy().normalize().mult(Math.hypot(width, height));
      viz.dashedLine(extension.copy().mult(-1), extension, COL.b, 70);
    }
    drawVector(origin, b, COL.b);
    drawVector(origin, a, COL.a);

    if (showProjection) {
      const foot = b.copy().normalize().mult(measures.projection * viz.unit);
      drawProjection(origin, a, foot, measures.projection);
    }
  }

  viz.drawHandles();
  setHidden('sum-box', !showSum || proofT > 0);
  setHidden('proof-box', !showProof);
  if (showProof) updateProofPanel(aUnits, bUnits, measures);
  updatePanel(aUnits, bUnits, measures);
}

function measure(a, b) {
  const dot = a.x * b.x + a.y * b.y;
  const lengthA = Math.hypot(a.x, a.y), lengthB = Math.hypot(b.x, b.y);
  const cosine = lengthA && lengthB ? Math.max(-1, Math.min(1, dot / (lengthA * lengthB))) : null;
  return { dot, lengthB, cosine, projection: lengthB ? dot / lengthB : null };
}

function drawVector(origin, tip, col) {
  if (tip.magSq() > 0) viz.arrow(origin, tip, col);
}

function drawProjection(origin, tip, foot, projection) {
  viz.dashedLine(tip, foot, COL.white, 100);
  if (foot.mag() >= 12) {
    viz.arrow(origin, foot, COL.proj, 5);
  } else {
    const point = viz.toScreen(foot);
    push();
    noStroke();
    fill(COL.proj);
    circle(point.x, point.y, 8);
    pop();
  }
  const label = `p = ${numberText(projection)}`;
  if (foot.magSq() < 1e-12) {
    viz.label(foot, label, COL.proj, 25, 24);
    return;
  }
  const direction = foot.copy().normalize();
  const side = foot.x * tip.y - foot.y * tip.x > 0 ? -1 : 1;
  viz.label(foot.copy().mult(0.5), label, COL.proj, -direction.y * side * 24, -direction.x * side * 24);
}

function drawRotation(origin, a, b, { projection, cosine }, showProjection) {
  const angle = Math.atan2(b.y, b.x);
  const progress = proofT * proofT * (3 - 2 * proofT);
  const ar = a.copy().rotate(-angle * progress), br = b.copy().rotate(-angle * progress);

  drawVector(origin, a, fade(COL.a, 60));
  drawVector(origin, b, fade(COL.b, 60));
  drawVector(origin, br, COL.b);
  drawVector(origin, ar, COL.a);

  if (proofT < 1) return;
  if (showProjection) drawProjection(origin, ar, viz.fromUnits(projection, 0), projection);

  if (cosine === null) return;
  const angleA = Math.atan2(ar.y, ar.x);
  const center = viz.toScreen(origin);
  push();
  noFill();
  stroke(255, 255, 255, 110);
  strokeWeight(1.5);
  if (angleA > 0) arc(center.x, center.y, 64, 64, -angleA, 0);
  if (angleA < 0) arc(center.x, center.y, 64, 64, 0, -angleA);
  pop();
  viz.label(createVector(Math.cos(angleA / 2) * 46, Math.sin(angleA / 2) * 46), 'θ', COL.white);
}

function updateProofPanel(a, b, { dot, lengthB, projection }) {
  if (!lengthB) {
    set('pfA', '—');
    set('pfB', '—');
    set('pfCalc', '—');
    set('pf-note', '先把蓝箭头拖离原点，给它一个方向。');
    return;
  }
  const ar = a.copy().rotate(-Math.atan2(b.y, b.x));
  const br = { x: lengthB, y: 0 };
  set('pfA', pairText(projection, ar.y));
  set('pfB', pairText(br.x, br.y));
  set('pfCalc', dotText({ x: projection, y: ar.y }, br, dot));
  set('pf-note', '旋转后，红箭头的横坐标就是 p。蓝箭头的纵坐标为 0，纵向乘积也是 0。');
}

function updatePanel(a, b, { dot, lengthB, cosine, projection }) {
  set('va', pairText(a.x, a.y));
  set('vb', pairText(b.x, b.y));
  set('vsum', pairText(a.x + b.x, a.y + b.y));
  set('dot', numberText(dot));
  set('theta', cosine === null ? '—' : `${numberText(Math.acos(cosine) * 180 / Math.PI, 1)}°`);
  set('cosine', cosine === null ? '—' : numberText(cosine));
  set('length-b', numberText(lengthB));
  set('proj', projection === null ? '—' : numberText(projection));
  set('dot-by-coordinates', dotText(a, b, dot));
  set('dot-by-projection', projection === null ? '蓝箭头长度为 0，投影读数未定义。' : productText(projection, lengthB, dot));
}

function dotText(a, b, dot) {
  const [ax, ay, bx, by] = [a.x, a.y, b.x, b.y].map(rounded);
  return `${factor(ax)} × ${factor(bx)} + ${factor(ay)} × ${factor(by)} ${relation(ax * bx + ay * by, dot)} ${numberText(dot)}`;
}

function productText(a, b, dot) {
  const first = rounded(a), second = rounded(b);
  return `${factor(first)} × ${factor(second)} ${relation(first * second, dot)} ${numberText(dot)}`;
}

const rounded = (value, digits = 2) => Number(value.toFixed(digits));
const numberText = (value, digits) => String(rounded(value, digits));
const pairText = (x, y) => `(${numberText(x)}, ${numberText(y)})`;
const factor = value => value < 0 ? `(${value})` : String(value);
const relation = (value, dot) => Math.abs(value - rounded(dot)) < 1e-9 ? '=' : '≈';
const set = (id, text) => { document.getElementById(id).textContent = text; };
const setHidden = (id, hidden) => { document.getElementById(id).hidden = hidden; };
const checked = id => document.getElementById(id).checked;
const fade = (col, alpha) => color(red(col), green(col), blue(col), alpha);

function mousePressed() {
  if (mouseX < 0 || mouseX > width || mouseY < 0 || mouseY > height) return;
  viz.onPressed();
  if (viz.isDragging()) return false;
}
function mouseDragged() {
  if (!viz.isDragging()) return;
  viz.onDragged();
  return false;
}
function mouseReleased() { viz.onReleased(); }
function touchStarted() {
  if (touches.length === 1) return mousePressed();
}
function touchEnded() {
  if (!viz.isDragging()) return;
  mouseReleased();
  return false;
}
