// 正常从共享样式表取色。样式表未读取时，画布仍使用完整的浅色配色。
const demoPalette = (() => {
  const css = getComputedStyle(document.documentElement);
  const fallback = {
    bg: '#ffffff', ink: '#191d20', muted: '#5e666e', grid: '#d7dce1', axis: '#68737e',
    accent: '#255ed6', red: '#c13542', green: '#147a46', yellow: '#906100',
    purple: '#704bb9', orange: '#b55014',
  };
  return Object.fromEntries(Object.entries(fallback).map(([name, value]) => {
    const token = css.getPropertyValue(`--${name}`).trim();
    return [name, /^#[0-9a-f]{6}$/i.test(token) ? token : value];
  }));
})();

// 透明色同时适用于原生 Canvas 和 p5.js。
function demoColor(name, opacity) {
  const rgb = parseInt(demoPalette[name].slice(1), 16);
  return `rgba(${rgb >> 16}, ${(rgb >> 8) & 255}, ${rgb & 255}, ${opacity})`;
}
