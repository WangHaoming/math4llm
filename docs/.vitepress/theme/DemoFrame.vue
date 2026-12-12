<script setup lang="ts">
// 在文章里嵌入 docs/public/demos/<name>/ 下的交互 demo
// 用法:<DemoFrame name="least-squares" title="..." />
//      长卷式 demo 不适合塞进 iframe,用 :embed="false" 只显示入口卡片
import { computed } from 'vue'
import { withBase } from 'vitepress'

const props = withDefaults(
  defineProps<{ name: string; entry?: string; title?: string; height?: number; embed?: boolean }>(),
  { entry: 'index.html', title: '交互 demo', height: 720, embed: true },
)

const src = computed(() => withBase(`/demos/${props.name}/${props.entry}`))
</script>

<template>
  <div class="demo-frame">
    <div class="demo-frame__bar">
      <span class="demo-frame__title">▶ {{ title }}</span>
      <!-- target 属性让 VitePress 路由放行,直接打开静态页面 -->
      <a class="demo-frame__open" :href="src" target="_blank" rel="noopener">在新窗口打开 ↗</a>
    </div>
    <iframe
      v-if="embed"
      :src="src"
      :title="title"
      :style="{ height: height + 'px' }"
      loading="lazy"
    />
  </div>
</template>
