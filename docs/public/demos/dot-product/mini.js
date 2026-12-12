const modes = {
  sum: { title: '沿两支箭头走', extent: [5.6, 5.6] },
  cosine: { title: '影子落在哪一边', extent: [1.6, 1.25] },
  projection: { title: '把影子投到斜线上', extent: [5, 5] },
  rotation: { title: '旋转到 x 轴', extent: [5.6, 5] },
  compare: { title: '同一个点积，两种算法', extent: [6.8, 8.7] },
};

const requested = new URLSearchParams(location.search).get('mode');
const mode = Object.hasOwn(modes, requested) ? requested : 'sum';
const canvasHolder = document.getElementById('canvas-holder');
const panel = document.getElementById('controls');
const base = EXAMPLES['example-base'];
const sign = EXAMPLES['example-sign'];
let viz;
let colors;
let cosineAngle = 60;
let signExample = false;
let doubled = false;
let rotationStarted = null;
let rotationProgress = 0;

document.title = modes[mode].title;
document.querySelector('.mini').dataset.mode = mode;
panel.setAttribute('aria-label', modes[mode].title);
panel.append(document.getElementById(mode).content.cloneNode(true));

function readout(id, text) {
  document.getElementById(id).textContent = text;
}

function canvasSize() {
  return [canvasHolder.clientWidth, canvasHolder.clientHeight];
}

function unitFor(w, h) {
  const [x, y] = signExample ? [2.7, 1.7] : modes[mode].extent;
  return Math.max(1, Math.min(76, (w / 2 - 14) / x, (h / 2 - 14) / y));
}

function resetHandles() {
  viz.removeHandle('a');
  viz.removeHandle('b');
  if (mode === 'sum' || mode === 'projection' || mode === 'compare') {
    const a = signExample ? sign.a : base.a;
    viz.addHandle('a', a[0], a[1], colors.a);
  }
  if (mode === 'sum' || mode === 'projection') {
    viz.addHandle('b', base.b[0], base.b[1], colors.b);
  }
}

function setup() {
  const [w, h] = canvasSize();
  const canvas = createCanvas(w, h);
  canvas.parent(canvasHolder);
  canvas.elt.setAttribute('role', 'img');
  canvas.elt.setAttribute('aria-label', modes[mode].title + '的坐标图');
  canvas.elt.addEventListener('touchcancel', mouseReleased);

  viz = MathViz({ w, h, unit: unitFor(w, h) });
  const p = viz.palette;
  colors = { a: color(p.red), b: color(p.accent), sum: color(p.green), proj: color(p.yellow), ink: color(p.ink) };
  resetHandles();
  bindControls();
  noLoop();

  new ResizeObserver(() => {
    const [nw, nh] = canvasSize();
    if (!nw || !nh || (nw === width && nh === height)) return;
    resizeCanvas(nw, nh, true);
    viz.resize(nw, nh, unitFor(nw, nh));
    redraw();
  }).observe(canvasHolder);
}

function bindControls() {
  document.getElementById('reset')?.addEventListener('click', () => {
    resetHandles();
    redraw();
  });

  const slider = document.getElementById('angle');
  slider?.addEventListener('input', () => {
    cosineAngle = Number(slider.value);
    redraw();
  });
  for (const button of panel.querySelectorAll('[data-angle]')) {
    button.addEventListener('click', () => {
      const degrees = Number(button.dataset.angle);
      if (slider) {
        slider.value = degrees;
        cosineAngle = degrees;
      } else {
        const a = unitDirection(degrees);
        viz.onReleased();
        viz.addHandle('a', a.x, a.y, colors.a);
      }
      redraw();
    });
  }

  document.getElementById('play')?.addEventListener('click', () => {
    readout('play', '重播旋转');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      rotationProgress = 1;
      redraw();
      return;
    }
    rotationStarted = millis();
    rotationProgress = 0;
    loop();
  });

  const double = document.getElementById('double');
  double?.addEventListener('click', () => {
    doubled = !doubled;
    double.setAttribute('aria-pressed', String(doubled));
    redraw();
  });

  const signButton = document.getElementById('sign');
  signButton?.addEventListener('click', () => {
    signExample = !signExample;
    doubled = false;
    double.setAttribute('aria-pressed', 'false');
    double.hidden = signExample;
    signButton.textContent = signExample ? '返回计算例' : '点积正负';
    signButton.setAttribute('aria-pressed', String(signExample));
    document.getElementById('sign-angles').hidden = !signExample;
    viz.resize(width, height, unitFor(width, height));
    resetHandles();
    redraw();
  });
}

// 预设落在坐标轴上时使用精确的 0，便于读出垂直时的投影。
function unitDirection(degrees) {
  const radians = degrees * Math.PI / 180;
  return { x: degrees === 90 ? 0 : Math.cos(radians), y: degrees % 180 === 0 ? 0 : Math.sin(radians) };
}

function vectors() {
  if (mode === 'cosine') {
    const a = unitDirection(cosineAngle);
    return [viz.fromUnits(a.x, a.y), viz.fromUnits(1, 0)];
  }
  if (mode === 'rotation') {
    return [viz.fromUnits(...base.a), viz.fromUnits(...base.b)];
  }
  if (mode === 'compare') {
    const [x, y] = signExample ? sign.b : base.b;
    const scale = doubled ? 2 : 1;
    return [viz.handle('a'), viz.fromUnits(x * scale, y * scale)];
  }
  return [viz.handle('a'), viz.handle('b')];
}

function arrow(v, color) {
  if (v.magSq() > 0) viz.arrow(viz.fromUnits(0, 0), v, color);
}

function vectorPair(a, b, projection) {
  if (projection !== null) {
    const extension = b.copy().setMag(Math.hypot(width, height));
    viz.dashedLine(extension.copy().mult(-1), extension, colors.b, 125);
  }
  arrow(b, colors.b);
  arrow(a, colors.a);
  if (projection !== null) {
    const foot = b.copy().normalize().mult(projection * viz.unit);
    drawProjection(viz, a, foot, projection, colors, false);
  }
}

function drawSum(a, b) {
  const sum = a.copy().add(b);
  viz.dashedLine(a, sum, colors.b, 150);
  viz.dashedLine(b, sum, colors.a, 150);
  arrow(sum, colors.sum);
  arrow(b, colors.b);
  arrow(a, colors.a);

  const au = viz.toUnits(a), bu = viz.toUnits(b), total = viz.toUnits(sum);
  readout('sum-equation', [
    pairText(au.x, au.y), '+', pairText(bu.x, bu.y), '=', pairText(total.x, total.y),
  ].join(' '));
}

function drawRotation(a, b) {
  if (rotationStarted !== null) {
    rotationProgress = Math.min(1, (millis() - rotationStarted) / 900);
    if (rotationProgress >= 1) {
      rotationStarted = null;
      noLoop();
    }
  }
  const progress = rotationProgress * rotationProgress * (3 - 2 * rotationProgress);
  const angle = -Math.atan2(b.y, b.x) * progress;
  const ar = a.copy().rotate(angle), br = b.copy().rotate(angle);
  const au = viz.toUnits(a), bu = viz.toUnits(b);
  const dot = measure(au, bu).dot;
  const nextA = viz.toUnits(ar), nextB = viz.toUnits(br);
  vectorPair(ar, br, measure(nextA, nextB).projection);
  readout('dot-value', 'a · b = ' + numberText(dot));
  readout('before', dotText(au, bu, dot));
  readout('rotation-stage', rotationProgress === 1 ? '旋转后' : '当前');
  readout('after', dotText(nextA, nextB, dot));
}

function draw() {
  viz.drawGrid();
  viz.drawTicks(undefined, Math.max(1, Math.ceil(18 / viz.unit)));
  const [a, b] = vectors();

  if (mode === 'sum') {
    drawSum(a, b);
  } else if (mode === 'rotation') {
    drawRotation(a, b);
  } else {
    const au = viz.toUnits(a), bu = viz.toUnits(b);
    const { dot, lengthB, cosine, projection } = measure(au, bu);
    vectorPair(a, b, projection);
    if (mode === 'cosine') {
      readout('angle-value', cosineAngle + '°');
      readout('cosine-value', '投影读数 = cos θ = ' + numberText(projection));
    } else if (mode === 'projection') {
      readout('angle-value', '夹角 θ = ' + (cosine === null ? '—' : numberText(Math.acos(cosine) * 180 / Math.PI, 1) + '°'));
      readout('projection-value', '投影 p = ' + (projection === null ? '—（蓝箭头长度为 0）' : numberText(projection)));
    } else {
      readout('coordinates', dotText(au, bu, dot));
      readout('projection-equation', productText(projection, lengthB, dot));
    }
  }
  viz.drawHandles();
}

function mousePressed() {
  if (mouseX < 0 || mouseX > width || mouseY < 0 || mouseY > height) return;
  viz.onPressed();
  if (viz.isDragging()) return false;
}

function mouseDragged() {
  if (!viz.isDragging()) return;
  // 超出画布时保留最后一个可见位置，方便重新抓取箭头。
  if (mouseX >= 10 && mouseX <= width - 10 && mouseY >= 10 && mouseY <= height - 10) {
    viz.onDragged();
    redraw();
  }
  return false;
}

function mouseReleased() { viz.onReleased(); }
function touchStarted() { if (touches.length === 1) return mousePressed(); }
function touchEnded() {
  if (!viz.isDragging()) return;
  mouseReleased();
  return false;
}
