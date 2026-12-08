> **规划中:** 微分 · 导数(割线逼近切线,看导数作为瞬时变化率的含义)。

这几个 demo 不是彼此孤立的,而是一条循序渐进的线索:**点积**埋下「投影」的
伏笔,**最小二乘**回收它(最优解就是一次投影),**正交投影**把「投影」讲到
几何本质,最后**神经网络**里最重要的那次运算又正是点积。建议按上表顺序体验。

每篇文章(`docs/posts/<name>/index.md`)详细讲解它所演示概念的几何 / 物理意义
——那才是本项目的核心价值,画面只是入口。

## 运行

站点用 [VitePress](https://vitepress.dev/) 生成,文章即 markdown,demo 是纯静态页面。

```bash
npm install
npm run docs:dev      # 本地开发,http://localhost:5173/math4llm/
npm run docs:build    # 构建到 docs/.vitepress/dist(含死链检查)
npm run docs:preview  # 预览构建结果
```

demo 本身无构建步骤。单独调某个 demo 时,也可以在 `docs/public/` 下起静态服务器:

```bash
cd docs/public && python3 -m http.server 8000
# 访问 http://localhost:8000/demos/<name>/index.html
```

## 部署

推送到 `main` 后,GitHub Actions(`.github/workflows/deploy.yml`)自动构建并发布到
GitHub Pages。首次启用需在仓库 **Settings → Pages → Build and deployment → Source**
选 **GitHub Actions**。

## 技术栈

- **VitePress** —— 博客站点:首页、文章、侧边栏、全文搜索;公式由 markdown-it-mathjax3 在构建时渲染。
- **p5.js** —— demo 的画布、动画、交互(用「全局模式」)。
- **KaTeX** —— demo 面板里的公式。
- demo 的第三方库全部走 CDN,**没有打包器、没有构建步骤**。

不是每个 demo 都长一个样,渲染方式按需要而定:

| demo | 渲染方式 |
|------|----------|
| dot-product、least-squares | p5.js 2D + 公共层 `MathViz` |
| orthogonal-projection | p5.js **WEBGL**(三维场景,自带专属绘制,不走 MathViz) |
| what-is-nn、nn-least-squares | 纯原生 `<canvas>` + 少量 JS,自成一页(不依赖 p5 / KaTeX) |

新增二维图形类 demo 时,优先复用公共层;只有确实需要三维或整页叙事时,才像
后两类 demo 那样另起炉灶。

## 目录结构

```
math4llm/
├── README.md / project.md      # 本文件:面向开发者的项目说明
├── CLAUDE.md / AGENTS.md       # 给 AI 助手的项目约定
├── package.json                # VitePress 依赖与 docs:* 脚本
├── .github/workflows/deploy.yml
└── docs/                       # VitePress 源目录
    ├── .vitepress/
    │   ├── config.mts          # 站点配置:导航、侧边栏(文章顺序)、搜索
    │   └── theme/              # DemoFrame 组件 + custom.css
    ├── index.md                # 首页
    ├── posts/
    │   ├── index.md            # 全部文章
    │   └── <name>/index.md     # 文章(配图放同目录;todo.md 等草稿不参与建站)
    └── public/                 # 原样拷贝到站点根
        ├── shared/             # demo 公共层:style.css / math-canvas.js / katex-setup.js
        └── demos/<name>/       # demo 本体:index.html + sketch.js ...
```

线上地址:文章在 `/math4llm/posts/<name>/`,demo 在 `/math4llm/demos/<name>/index.html`。

> **约定:** 每个 demo 对应**且只对应一篇**文章 `docs/posts/<name>/index.md`,既说明
> 如何交互,又详细讲透所演示概念的几何 / 物理意义,不另建平行讲解文档。

## 加一个新 demo

以最常见的二维图形 demo 为例:

1. 新建 `docs/public/demos/<name>/`,如 `docs/public/demos/derivative/`,复制
   [`docs/public/demos/dot-product/`](docs/public/demos/dot-product/) 作模板。
2. 改 `index.html` 的标题与面板内容。
3. 写 `sketch.js`,用公共层 `MathViz` 起步:

   ```js
   let viz;
   function setup() {
     const c = createCanvas(560, 560); c.parent('canvas-holder');
     viz = MathViz({ size: 560, unit: 40 });
     viz.addHandle('p', 2, 1, color(255, 107, 107)); // 可拖端点(数学单位)
     KatexSetup();
   }
   function draw() {
     background(15, 17, 23);
     viz.drawGrid();
     viz.arrow(createVector(0, 0), viz.handle('p'), color(255, 107, 107));
     viz.drawHandles();
   }
   function mousePressed()  { viz.onPressed(); }
   function mouseDragged()  { viz.onDragged(); }
   function mouseReleased() { viz.onReleased(); }
   ```

4. 写文章 `docs/posts/<name>/index.md`,说明用法并讲透该概念的几何 / 物理意义(参考
   [`docs/posts/dot-product/index.md`](docs/posts/dot-product/index.md)),开头嵌入 demo:

   ```md
   <DemoFrame name="derivative" title="微分 · 导数" />
   ```

5. 把文章挂上站点:`docs/.vitepress/config.mts` 的 `posts` 数组、首页
   `docs/index.md` 的 `features`、`docs/posts/index.md` 的表格。
6. `npm run docs:build`,确认无死链、公式正常。

需要三维场景或整页长文时,不必套 `MathViz`——参考
[`docs/public/demos/orthogonal-projection/`](docs/public/demos/orthogonal-projection/)(WEBGL)与
[`docs/public/demos/what-is-nn/`](docs/public/demos/what-is-nn/)(原生 canvas)。

### MathViz API 速查

| 方法 | 作用 |
|------|------|
| `MathViz({size, unit, snap})` | 创建画布助手;`unit` = 1 数学单位的像素数 |
| `drawGrid()` | 画网格与坐标轴 |
| `arrow(from, to, col, w)` | 画带箭头的向量(参数为数学像素向量) |
| `dashedLine(from, to, col, alpha)` | 虚线 |
| `addHandle(name, x, y, col)` | 注册可拖端点,初始位置用数学单位 |
| `handle(name)` / `units(name)` | 取端点的数学像素 / 数学单位坐标 |
| `drawHandles()` | 画所有端点 |
| `onPressed / onDragged / onReleased()` | 在 p5 鼠标事件里转发 |

**坐标约定:** 数学坐标系 y 轴朝上,原点在画布中心。
