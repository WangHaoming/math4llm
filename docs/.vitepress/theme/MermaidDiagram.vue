<script setup lang="ts">
import { onMounted, ref, useId } from 'vue'

const props = defineProps<{ code: string }>()
const svg = ref('')
const error = ref('')
const id = `mermaid-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`

onMounted(async () => {
  try {
    // 仅在浏览器加载绘图库，构建时保留可读的图表源码。
    const { default: mermaid } = await import('mermaid')
    mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'neutral' })
    const result = await mermaid.render(id, props.code)
    svg.value = result.svg
  } catch (cause) {
    error.value = String(cause)
  }
})
</script>

<template>
  <div class="mermaid-diagram">
    <div v-if="svg" v-html="svg" />
    <pre v-else><code>{{ code }}</code></pre>
    <p v-if="error" role="alert">图表加载失败：{{ error }}</p>
  </div>
</template>

<style scoped>
.mermaid-diagram { overflow-x: auto; margin: 24px 0; }
.mermaid-diagram :deep(svg) { display: block; margin: auto; }
</style>
