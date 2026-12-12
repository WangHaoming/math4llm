// 完整演示和小面板共用示例、读数与投影图形。
const EXAMPLES = {
  'example-sign': { a: [1, 0], b: [2, 0] },
  'example-base': { a: [2, 1], b: [3, 4] },
  'example-double': { a: [2, 1], b: [6, 8] },
};

function measure(a, b) {
  const dot = a.x * b.x + a.y * b.y;
  const lengthA = Math.hypot(a.x, a.y), lengthB = Math.hypot(b.x, b.y);
  const cosine = lengthA && lengthB ? Math.max(-1, Math.min(1, dot / (lengthA * lengthB))) : null;
  return { dot, lengthB, cosine, projection: lengthB ? dot / lengthB : null };
}

function drawProjection(viz, tip, foot, projection, colors, showLabel = true) {
  viz.dashedLine(tip, foot, colors.ink, 170);
  if (foot.mag() >= 12) {
    viz.arrow(viz.fromUnits(0, 0), foot, colors.proj, 5);
  } else {
    const point = viz.toScreen(foot);
    push();
    noStroke();
    fill(colors.proj);
    circle(point.x, point.y, 8);
    pop();
  }
  if (!showLabel) return;
  const label = `p = ${numberText(projection)}`;
  if (foot.magSq() < 1e-12) {
    viz.label(foot, label, colors.proj, 25, 24);
    return;
  }
  const direction = foot.copy().normalize();
  const side = foot.x * tip.y - foot.y * tip.x > 0 ? -1 : 1;
  viz.label(foot.copy().mult(0.5), label, colors.proj, -direction.y * side * 24, -direction.x * side * 24);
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
