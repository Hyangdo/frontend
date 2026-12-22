<script setup lang="ts">
// 지도나 거리 사진을 불러오는 동안 종이색 바탕 가운데에 보여주는 표시. 점 격자가 물결치며 지난 시간을 센다(Vue Bits의 Lattice Loader 참고).
// 지도가 준비되면 지도 밑에 깔린 채 지도가 서서히 덮고, 그 뒤 지워진다.
import { onBeforeUnmount, onMounted, ref } from "vue";

withDefaults(defineProps<{ label?: string }>(), { label: "지도 펼치는 중" });

const elapsed = ref(0);
let timer = 0;
onMounted(() => {
  const start = performance.now();
  timer = window.setInterval(() => (elapsed.value = (performance.now() - start) / 1000), 100);
});
onBeforeUnmount(() => clearInterval(timer));
</script>

<template>
  <div class="map-loading" role="status">
    <p>
      <span class="cells" aria-hidden="true"
        ><i v-for="k in 9" :key="k" :style="{ '--k': k }"
      /></span>
      {{ label }}
      <span class="time" aria-hidden="true">{{ elapsed.toFixed(1) }}s</span>
    </p>
  </div>
</template>

<style scoped>
.map-loading {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  /* 흰 바탕 대신 지도 자리와 같은 종이색에 종이 결 */
  background: var(--grain), var(--color-bg-subtle);
}
p {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  color: var(--color-text);
  font-size: var(--text-sm);
}
/* 3×3 먹점이 차례로 밝아지는 물결 */
.cells {
  display: grid;
  grid-template-columns: repeat(3, 6px);
  gap: 2px;
}
.cells i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.15;
  animation: wave 1.2s ease-in-out infinite;
  animation-delay: calc(var(--k) * 0.09s);
}
@keyframes wave {
  40% {
    opacity: 1;
  }
}
.time {
  color: var(--color-text-muted);
  font:
    500 var(--text-2xs) / 1 ui-monospace,
    "SF Mono",
    Menlo,
    Consolas,
    monospace;
  font-variant-numeric: tabular-nums;
}
@media (prefers-reduced-motion: reduce) {
  .cells i {
    animation: none;
    opacity: 0.6;
  }
}
</style>
