// 本章的计算核心:数据解码、和第一章完全相同的网络、两种下山、以及最小二乘(正规方程)。
// 不碰 DOM——浏览器里挂成全局 NN,Node 里也能 require 进来验证 README 里的数字。
'use strict';

const NN = (function () {
  const S = 14, PX = S * S, OUT = 10, HIDDEN = 64;
  const HP = { batch: 32, epochs: 20, lr: 0.2, nTrain: 6000, seed: 42 };   // 与第一章默认配置一致

  // ── 数据 ──────────────────────────────────────────────────────────────────
  function b64ToU8(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  // 第一章默认只用库里前 6000 张训练卡片,考试 500 张
  function loadData(MNIST) {
    const n = HP.nTrain;
    const trainImages = b64ToU8(MNIST.trainImages).subarray(0, n * PX);
    const trainLabels = b64ToU8(MNIST.trainLabels).subarray(0, n);
    const testImages = b64ToU8(MNIST.testImages);
    const testLabels = b64ToU8(MNIST.testLabels);
    const trainX = Float32Array.from(trainImages, v => v / 255);
    const testX = Float32Array.from(testImages, v => v / 255);
    return { nTrain: n, nTest: MNIST.nTest, trainImages, trainLabels, trainX, testImages, testLabels, testX };
  }

  // ── 随机数(与第一章同一套,保证"出厂状态"一模一样)──────────────────────────
  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function makeRandn(rng) {
    return () => Math.sqrt(-2 * Math.log(rng() + 1e-12)) * Math.cos(2 * Math.PI * rng());
  }

  // ── 模型:196 → H(ReLU) → 10,没有偏置(和第一章一样)────────────────────────
  // H = 0 表示"没有隐藏层":像素直接接到投票层
  function initModel(seed = HP.seed, H = HIDDEN) {
    const randn = makeRandn(mulberry32(seed));
    const W1 = new Float32Array(PX * H);
    const d = H || PX;
    const W2 = new Float32Array(d * OUT);
    const s1 = Math.sqrt(2 / PX), s2 = Math.sqrt(2 / d);       // He 初始化
    for (let i = 0; i < W1.length; i++) W1[i] = randn() * s1;
    for (let i = 0; i < W2.length; i++) W2[i] = randn() * s2;
    return { H, W1, W2 };
  }
  function cloneModel(m) { return { H: m.H, W1: m.W1.slice(), W2: m.W2.slice() }; }
  const featDim = m => m.H || PX;

  // 一张卡片的特征(隐藏层输出);没有隐藏层时特征就是像素本身
  function featuresOne(m, X, idx, out) {
    const H = m.H, xo = idx * PX;
    if (!H) { for (let i = 0; i < PX; i++) out[i] = X[xo + i]; return out; }
    const W1 = m.W1;
    for (let j = 0; j < H; j++) {
      let z = 0;
      for (let i = 0; i < PX; i++) z += X[xo + i] * W1[i * H + j];
      out[j] = z > 0 ? z : 0;                                   // ReLU
    }
    return out;
  }
  // 投票层:10 个分数 z = h·W2
  function scoresOf(m, h, out) {
    const d = featDim(m), W2 = m.W2;
    for (let k = 0; k < OUT; k++) {
      let z = 0;
      for (let j = 0; j < d; j++) z += h[j] * W2[j * OUT + k];
      out[k] = z;
    }
    return out;
  }
  function softmax(z) {
    let m = -Infinity;
    for (const v of z) m = Math.max(m, v);
    const p = Array.from(z, v => Math.exp(v - m));
    const s = p.reduce((a, b) => a + b, 0);
    return p.map(v => v / s);
  }
  const argmax = z => { let b = 0; for (let k = 1; k < z.length; k++) if (z[k] > z[b]) b = k; return b; };

  function predictOne(m, X, idx) {
    const h = featuresOne(m, X, idx, new Float64Array(featDim(m)));
    const z = scoresOf(m, h, new Float64Array(OUT));
    return { h, z, pred: argmax(z) };
  }
  function evalAccuracy(m, X, labels, n) {
    const h = new Float64Array(featDim(m)), z = new Float64Array(OUT);
    let ok = 0;
    for (let s = 0; s < n; s++) {
      featuresOne(m, X, s, h); scoresOf(m, h, z);
      if (argmax(z) === labels[s]) ok++;
    }
    return ok / n;
  }
  // 平均平方误差:每张卡 Σ_k (z_k − y_k)²,再对卡片取平均
  function meanSquaredError(m, X, labels, n) {
    const h = new Float64Array(featDim(m)), z = new Float64Array(OUT);
    let sum = 0;
    for (let s = 0; s < n; s++) {
      featuresOne(m, X, s, h); scoresOf(m, h, z);
      for (let k = 0; k < OUT; k++) { const e = z[k] - (k === labels[s] ? 1 : 0); sum += e * e; }
    }
    return sum / n;
  }

  // ── 下山:一步 SGD。lossKind = 'mse'(平方误差)或 'ce'(交叉熵,第一章原样)──
  // 两者只差输出层的"调整信号" dz:
  //   平方误差  dz = 2(z − y) / B        —— 就是残差
  //   交叉熵    dz = (softmax(z) − y) / B —— 概率版的残差
  // 返回 {loss, dz0}:本批平均犯错程度、第一张卡片的调整信号(供页面展示)
  function trainStep(m, X, labels, idxs, lossKind, lr = HP.lr) {
    const H = m.H, W1 = m.W1, W2 = m.W2, B = idxs.length;
    const xs = new Float32Array(B * PX);
    for (let b = 0; b < B; b++) xs.set(X.subarray(idxs[b] * PX, (idxs[b] + 1) * PX), b * PX);
    const h = new Float32Array(B * H), z = new Float32Array(B * OUT);
    for (let b = 0; b < B; b++) {
      const xo = b * PX, ho = b * H, zo = b * OUT;
      for (let j = 0; j < H; j++) {
        let t = 0;
        for (let i = 0; i < PX; i++) t += xs[xo + i] * W1[i * H + j];
        h[ho + j] = t > 0 ? t : 0;
      }
      for (let k = 0; k < OUT; k++) {
        let t = 0;
        for (let j = 0; j < H; j++) t += h[ho + j] * W2[j * OUT + k];
        z[zo + k] = t;
      }
    }
    let loss = 0;
    const dz = new Float32Array(B * OUT);
    for (let b = 0; b < B; b++) {
      const y = labels[idxs[b]], zo = b * OUT;
      if (lossKind === 'ce') {
        let mx = -Infinity;
        for (let k = 0; k < OUT; k++) mx = Math.max(mx, z[zo + k]);
        let sum = 0;
        for (let k = 0; k < OUT; k++) sum += Math.exp(z[zo + k] - mx);
        for (let k = 0; k < OUT; k++) {
          const p = Math.exp(z[zo + k] - mx) / sum;
          if (k === y) loss -= Math.log(p + 1e-12);
          dz[zo + k] = (p - (k === y ? 1 : 0)) / B;
        }
      } else {
        for (let k = 0; k < OUT; k++) {
          const e = z[zo + k] - (k === y ? 1 : 0);
          loss += e * e;
          dz[zo + k] = 2 * e / B;
        }
      }
    }
    loss /= B;
    const dz0 = Array.from(dz.subarray(0, OUT), v => v * B);    // 第一张卡片的信号(还原掉 /B)

    // 反向传播:先用旧 W2 算 dh,再更新 W2,最后更新 W1(顺序与第一章一致)
    const dh = new Float32Array(B * H);
    for (let b = 0; b < B; b++) {
      const ho = b * H, zo = b * OUT;
      for (let j = 0; j < H; j++) {
        if (h[ho + j] <= 0) continue;                          // ReLU 的尖角:没被激活的不传信号
        let g = 0;
        for (let k = 0; k < OUT; k++) g += dz[zo + k] * W2[j * OUT + k];
        dh[ho + j] = g;
      }
    }
    for (let j = 0; j < H; j++) {
      for (let k = 0; k < OUT; k++) {
        let g = 0;
        for (let b = 0; b < B; b++) g += h[b * H + j] * dz[b * OUT + k];
        W2[j * OUT + k] -= lr * g;
      }
    }
    const dW1 = new Float32Array(PX * H);
    for (let b = 0; b < B; b++) {
      const xo = b * PX, ho = b * H;
      for (let j = 0; j < H; j++) {
        const g = dh[ho + j];
        if (g === 0) continue;
        for (let i = 0; i < PX; i++) dW1[i * H + j] += g * xs[xo + i];
      }
    }
    for (let i = 0; i < PX * H; i++) W1[i] -= lr * dW1[i];
    return { loss, dz0 };
  }

  // 与第一章相同的洗牌方式:每一遍把 6000 张卡片打乱,按 32 张一批取
  function makeBatcher(n, seed = HP.seed) {
    const rng = mulberry32(seed * 1000 + 1);
    let perm = null, pos = 0;
    return function next() {
      if (!perm || pos + HP.batch > n) {
        perm = new Int32Array(n);
        for (let i = 0; i < n; i++) perm[i] = i;
        for (let i = n - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          const t = perm[i]; perm[i] = perm[j]; perm[j] = t;
        }
        pos = 0;
      }
      const idxs = perm.subarray(pos, pos + HP.batch);
      pos += HP.batch;
      return idxs;
    };
  }
  const totalSteps = n => HP.epochs * Math.floor(n / HP.batch);

  // ── 最小二乘:正规方程 (HᵀH + λI) W2 = HᵀY ───────────────────────────────
  // 分两半做,方便页面分片计算、显示进度:
  //   1. accumulate:扫一遍卡片,累加 G = HᵀH(d×d)与 R = HᵀY(d×10)
  //   2. solve:Cholesky 分解解出 W2;λ = 0 且 G 不可逆时返回 null
  function newNormalEq(m) {
    const d = featDim(m);
    return { d, n: 0, G: new Float64Array(d * d), R: new Float64Array(d * OUT), h: new Float64Array(d) };
  }
  function accumulate(eq, m, X, labels, from, to) {
    const { d, G, R, h } = eq;
    for (let s = from; s < to; s++) {
      featuresOne(m, X, s, h);
      const y = labels[s];
      for (let i = 0; i < d; i++) {
        const hi = h[i];
        if (hi === 0) continue;
        R[i * OUT + y] += hi;                                  // Y 是 one-hot:HᵀY 只加到答案那一列
        const row = i * d;
        for (let j = i; j < d; j++) G[row + j] += hi * h[j];
      }
      eq.n++;
    }
  }
  // 返回 {W2, zeroCols}:zeroCols = 在所有卡片上恒为 0 的特征个数(它们让 HᵀH 不可逆)
  function solve(eq, lam) {
    const { d, R } = eq;
    const G = eq.G.slice();
    let zeroCols = 0;
    for (let i = 0; i < d; i++) if (G[i * d + i] === 0) zeroCols++;
    for (let i = 0; i < d; i++) {
      G[i * d + i] += lam;
      for (let j = 0; j < i; j++) G[i * d + j] = G[j * d + i];
    }
    // Cholesky:G = L·Lᵀ(L 存在 G 的下三角)
    for (let j = 0; j < d; j++) {
      let s = G[j * d + j];
      for (let k = 0; k < j; k++) s -= G[j * d + k] * G[j * d + k];
      if (!(s > 1e-9 * (1 + Math.abs(G[j * d + j])))) return { W2: null, zeroCols };
      const ljj = Math.sqrt(s);
      G[j * d + j] = ljj;
      for (let i = j + 1; i < d; i++) {
        let t = G[i * d + j];
        for (let k = 0; k < j; k++) t -= G[i * d + k] * G[j * d + k];
        G[i * d + j] = t / ljj;
      }
    }
    const W2 = new Float32Array(d * OUT);
    const zv = new Float64Array(d);
    for (let c = 0; c < OUT; c++) {
      for (let i = 0; i < d; i++) {                            // 前代:L·z = R
        let t = R[i * OUT + c];
        for (let k = 0; k < i; k++) t -= G[i * d + k] * zv[k];
        zv[i] = t / G[i * d + i];
      }
      for (let i = d - 1; i >= 0; i--) {                       // 回代:Lᵀ·w = z
        let t = zv[i];
        for (let k = i + 1; k < d; k++) t -= G[k * d + i] * W2[k * OUT + c];
        W2[i * OUT + c] = t / G[i * d + i];
      }
    }
    return { W2, zeroCols };
  }
  // 同步版:一次算完(页面里大的情形用分片版,见 sketch.js)
  function solveHead(m, X, labels, n, lam) {
    const eq = newNormalEq(m);
    accumulate(eq, m, X, labels, 0, n);
    return Object.assign(solve(eq, lam), { eq });
  }
  // 两组投票层旋钮的相对差距 ‖A − B‖ / ‖B‖
  function relDiff(A, B) {
    let num = 0, den = 0;
    for (let i = 0; i < A.length; i++) { num += (A[i] - B[i]) ** 2; den += B[i] ** 2; }
    return Math.sqrt(num / den);
  }

  return {
    S, PX, OUT, HIDDEN, HP, loadData, mulberry32, makeRandn, initModel, cloneModel, featDim,
    featuresOne, scoresOf, softmax, argmax, predictOne, evalAccuracy, meanSquaredError,
    trainStep, makeBatcher, totalSteps, newNormalEq, accumulate, solve, solveHead, relDiff,
  };
})();

if (typeof module !== 'undefined') module.exports = NN;
