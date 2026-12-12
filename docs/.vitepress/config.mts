import { defineConfig } from 'vitepress'

const repo = 'https://github.com/WangHaoming/math4llm'

// 文章顺序即推荐阅读顺序;侧边栏、上一篇/下一篇都按这里排
const posts = [
  { text: '什么是神经网络', link: '/posts/what-is-nn/' },
  { text: '向量加法 · 点积', link: '/posts/dot-product/' },
  { text: '最小二乘 vs 最小绝对偏差', link: '/posts/least-squares/' },
  { text: '正交投影 · 最小二乘的几何本质', link: '/posts/orthogonal-projection/' },
  { text: '用最小二乘训练神经网络', link: '/posts/nn-least-squares/' },
  { text: '反向传播', link: '/posts/backpropagation/' },
]

// https://vitepress.dev/reference/site-config
export default defineConfig({
  lang: 'zh-CN',
  title: 'math4llm',
  description: '用交互式图像理解数学与机器学习里的核心概念',
  // 部署在 https://wanghaoming.github.io/math4llm/
  base: '/math4llm/',
  cleanUrls: true,
  lastUpdated: true,

  // 文章目录里的草稿 / 写作笔记不参与建站
  srcExclude: ['**/todo.md', '**/notes.md', '**/plan.md', '**/claude.md', '**/CLAUDE.md'],

  head: [['link', { rel: 'icon', href: '/math4llm/favicon.svg', type: 'image/svg+xml' }]],

  markdown: {
    math: true, // $...$ / $$...$$ 由 markdown-it-mathjax3 在构建时渲染
    lineNumbers: false,
    config(md) {
      // Mermaid 图交给客户端组件绘制，其余代码块沿用默认渲染。
      const fence = md.renderer.rules.fence!
      md.renderer.rules.fence = (tokens, idx, options, env, self) => {
        if (tokens[idx].info.trim() === 'mermaid') {
          const code = md.utils.escapeHtml(JSON.stringify(tokens[idx].content))
          return `<MermaidDiagram :code="${code}" />\n`
        }
        return fence(tokens, idx, options, env, self)
      }
    },
  },

  themeConfig: {
    nav: [
      { text: '首页', link: '/' },
      { text: '文章', link: '/posts/', activeMatch: '/posts/' },
    ],

    sidebar: {
      '/posts/': [
        { text: '导读', items: [{ text: '全部文章', link: '/posts/' }] },
        { text: '文章', items: posts },
      ],
    },

    socialLinks: [{ icon: 'github', link: repo }],

    editLink: {
      pattern: `${repo}/edit/main/docs/:path`,
      text: '在 GitHub 上编辑此页',
    },

    search: {
      provider: 'local',
      options: {
        translations: {
          button: { buttonText: '搜索', buttonAriaLabel: '搜索' },
          modal: {
            noResultsText: '没有找到结果',
            resetButtonTitle: '清除',
            footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' },
          },
        },
      },
    },

    outline: { level: [2, 3], label: '本页目录' },
    docFooter: { prev: '上一篇', next: '下一篇' },
    lastUpdated: { text: '最后更新' },
    returnToTopLabel: '回到顶部',
    sidebarMenuLabel: '目录',
    darkModeSwitchLabel: '外观',
    lightModeSwitchTitle: '切换到浅色模式',
    darkModeSwitchTitle: '切换到深色模式',

    footer: {
      message: '拖一拖、调一调,看公式背后的几何意义。',
    },
  },
})
