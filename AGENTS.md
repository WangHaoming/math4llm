# AGENTS.md

本文件供 Codex 每次执行任务时读取,记录本项目的目标与约定。

## 项目目标

**math4llm** 是一个数学可视化合集:用交互式图形界面帮助理解各种数学概念。
每个数学概念是一个独立的小 demo,配一篇讲解文章;用户通过拖动、调参等交互,
直观看到公式背后的几何意义或物理意义。全站用 **VitePress** 生成博客,部署在
GitHub Pages:<https://wanghaoming.github.io/math4llm/>。

已规划/进行中的 demo(`<name>` 同时是文章目录名和 demo 目录名):
- ✅ 什么是神经网络(`what-is-nn`)
- ✅ 向量加法 · 点积(`dot-product`)
- ✅ 回归 · 最小二乘法(`least-squares`)
- ✅ 正交投影 · 最小二乘的几何本质(`orthogonal-projection`)
- ✅ 神经网络 · 用最小二乘训练(`nn-least-squares`,数据复用 `demos/what-is-nn/mnist_data.js`)
- ⏳ 微分 · 导数
- (后续持续增加)

## 技术栈与运行方式

- **文章 / 站点**:VitePress(`docs/` 为源目录),公式用 `$...$` / `$$...$$`,
  构建时由 markdown-it-mathjax3 渲染。
- **demo**:p5.js(「全局模式」)+ KaTeX,第三方库走 CDN;demo 本身是纯静态页面,
  **无构建步骤**,不经过 VitePress 处理,原样拷贝到站点。
- 本地预览站点:`npm install` 后 `npm run docs:dev`;构建:`npm run docs:build`。
- 单独调某个 demo 也可在 `docs/public/` 下起 `python3 -m http.server 8000`。
- demo 里不要引入打包器 / ES module / 框架,除非项目明显需要且用户同意。
- 推送到 `main` 后,`.github/workflows/deploy.yml` 自动构建并发布到 GitHub Pages。

## 目录结构

```
math4llm/
├── README.md / project.md      # 面向开发者的项目说明
├── AGENTS.md                   # 本文件(CLAUDE.md 为给 Claude Code 的同内容副本)
├── package.json                # VitePress 依赖与 docs:* 脚本
├── .github/workflows/deploy.yml
└── docs/                       # VitePress 源目录
    ├── .vitepress/
    │   ├── config.mts          # 站点配置:导航、侧边栏(文章顺序)、搜索等
    │   └── theme/              # 默认主题扩展:DemoFrame 组件、custom.css
    ├── index.md                # 首页(hero + 文章卡片)
    ├── posts/
    │   ├── index.md            # 全部文章列表 + 阅读顺序
    │   └── <name>/
    │       ├── index.md        # 文章:用法 + 几何/物理意义
    │       ├── *.png / *.svg   # 文章配图(及其出图脚本)
    │       └── todo.md 等      # 草稿,不参与建站(见 config.mts 的 srcExclude)
    └── public/                 # 原样拷贝到站点根目录
        ├── shared/             # demo 公共层
        │   ├── style.css       # demo 面板样式
        │   ├── math-canvas.js  # MathViz:网格/坐标轴/坐标变换/箭头/可拖拽端点
        │   └── katex-setup.js  # KatexSetup():渲染页面 LaTeX
        └── demos/<name>/       # demo 本体,线上地址 /math4llm/demos/<name>/index.html
            ├── index.html
            └── sketch.js
```

## 硬性约定(每次新建/修改 demo 都要遵守)

1. **每个 demo 对应一篇文章 `docs/posts/<name>/index.md`,且只能有这一个说明(讲解)文档**
   ——不要另建 `basic.md` 等平行文档,讲解一律并入这篇文章。内容包含:
   - 该 demo **如何使用**(怎么交互、各开关/控件的作用)。
   - **详细讲解该 demo 所演示数学概念的几何意义或物理意义**(这是本项目核心价值,
     务必讲透,可配合"试试这几种情形"引导用户观察)。
   文章开头用 `<DemoFrame name="<name>" title="..." />` 嵌入 demo
   (长卷式整页 demo 加 `:embed="false"`,只显示入口卡片;`:height` 可调高度)。
   frontmatter 写一句 `description`。
2. 通用绘图能力(网格、坐标轴、坐标变换、箭头、可拖拽端点)一律复用
   `docs/public/shared/math-canvas.js` 里的 `MathViz`,不要在各 demo 里重复实现。
   新增的通用能力应加进公共层。
3. 坐标约定:数学坐标系 **y 轴朝上,原点在画布中心**。
4. 文章之间互链用相对路径(如 `[最小二乘](../least-squares/)`),不要写死
   `https://wanghaoming.github.io/...`;指向源码用 GitHub 仓库链接。
   VitePress 会检查死链,`npm run docs:build` 必须通过。
5. 新增 demo 后,同步三处:`docs/.vitepress/config.mts` 的 `posts` 数组(侧边栏 /
   上一篇下一篇顺序)、首页 `docs/index.md` 的 `features`(把"规划中"卡片换成带
   `link` 的正式卡片)、`docs/posts/index.md` 的文章表格。
6. demo 配色、面板布局沿用 `docs/public/shared/style.css` 既有风格,保持各 demo 视觉一致。
7. 代码注释用中文,风格与现有文件保持一致。
8. **文档里的字符画(ASCII art)对齐部分只用纯 ASCII 字符**(`/ | \ - + * . < > ^ =` 等);
   中文、希腊字母、°、·、全角制表符(╱│─┆●┴▶←)等"宽度不定"字符只能放在
   **行尾标注区**(其后不再有需要对齐的字符)或图外独立行——不同平台的等宽
   字体对这类字符按半角/全角处理不一,行中混排必然错位。需要多列中文对照时
   用 markdown 表格,不要用字符画硬对齐。

## 博客文章的标题和引用

- 文章主标题用 `#`。大节用 `## 一、标题`、`## 二、标题`、`## 三、标题`，按全文顺序编号。
- 小节用 `### 1. 标题`、`### 2. 标题`、`### 3. 标题`，每个大节下从 `1` 重新编号。
- 正文引用文章中的章节时，用标题或清楚的简称加跳转链接，例如 `[几何意义：影子 × 长度](#dot-product-comparison)`。跨文章引用使用相对路径，例如 `[几何意义：影子 × 长度](../dot-product/#dot-product-comparison)`。
- 需要被引用的标题可用 `{#dot-product-comparison}` 固定锚点。修改已有标题或编号时，保留原有锚点，让旧链接继续有效。交互界面中的步骤编号按实际界面填写。

## 添加新 demo 的步骤

1. 新建 `docs/public/demos/<name>/`,复制 `docs/public/demos/dot-product/` 作为模板;
   改 `index.html` 标题与面板,写 `sketch.js`(基于 `MathViz`)。
2. 新建 `docs/posts/<name>/index.md`(用法 + 几何/物理意义),开头嵌入 `<DemoFrame>`。
3. 按约定 5 把文章挂到侧边栏、首页和文章列表。
4. `npm run docs:build` 确认无死链、公式正常。

参考实现:`docs/public/demos/dot-product/` + `docs/posts/dot-product/index.md`。
