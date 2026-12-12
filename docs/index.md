---
layout: home

hero:
  name: math4llm
  text: 拖一拖,看懂公式
  tagline: 用交互式图像理解数学与机器学习里的核心概念——看公式背后的几何意义,而不是把公式背下来。
  actions:
    - theme: brand
      text: 从第一篇开始
      link: /posts/what-is-nn/
    - theme: alt
      text: 全部文章
      link: /posts/
    - theme: alt
      text: GitHub
      link: https://github.com/WangHaoming/math4llm

features:
  - icon: 🧠
    title: 什么是神经网络
    details: 在浏览器里现场训练一个迷你网络识别手写数字,亲眼看它从瞎猜到学会。
    link: /posts/what-is-nn/
    linkText: 神经网络
  - icon: 📐
    title: 向量加法 · 点积
    details: 拖动两个向量,实时看加法、夹角,以及点积的几何意义——投影。
    link: /posts/dot-product/
    linkText: 线性代数
  - icon: 📈
    title: 最小二乘 vs 最小绝对偏差
    details: 拖散点、调直线,同屏对比 L2 与 L1,看离群点如何拽走 L2 却拽不动 L1。
    link: /posts/least-squares/
    linkText: 回归
  - icon: 🧊
    title: 正交投影 · 最小二乘的几何本质
    details: 三维场景里拖 k、b,残差随「垂直程度」由灰变绿——最小二乘解就是垂足。
    link: /posts/orthogonal-projection/
    linkText: 线性代数
  - icon: 🧮
    title: 用最小二乘训练神经网络
    details: 投票层用正规方程一步算出,第一层仍要下山;再看平方误差为什么不适合分类。
    link: /posts/nn-least-squares/
    linkText: 神经网络
  - icon: 🔄
    title: 反向传播
    details: 拖动隐藏状态，看三条连接怎样改变总误差，再对比多轮除法反推与乘法反传。
    link: /posts/backpropagation/
    linkText: 神经网络
  - icon: ⏳
    title: 微分 · 导数(规划中)
    details: 割线逼近切线,看导数作为瞬时变化率的含义。
---
