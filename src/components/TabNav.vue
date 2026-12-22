<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from "vue-router";

// 탭 링크 묶음. 주소가 바뀌는 탭(게시판, 랭킹, 나의 공간)과 필터(분류)에 쓴다.
withDefaults(
  defineProps<{
    label: string;
    items: { key: string; label: string; to: RouteLocationRaw; active: boolean }[];
    /** tab은 화면을 바꾸는 탭, filter는 목록을 거르는 선택지 */
    kind?: "tab" | "filter";
  }>(),
  { kind: "tab" },
);
</script>

<template>
  <nav class="row" :class="kind === 'tab' ? 'tabs' : 'filters'" :aria-label="label">
    <RouterLink
      v-for="item in items"
      :key="item.key"
      :class="kind === 'tab' ? 'tab' : 'pill'"
      :to="item.to"
      :aria-current="item.active ? (kind === 'tab' ? 'page' : 'true') : undefined"
      >{{ item.label }}</RouterLink
    >
  </nav>
</template>

<style scoped>
/* 화면을 바꾸는 탭은 main.css의 큰 명조 탭(.tab), 필터는 .pill */
.tabs {
  flex-wrap: nowrap;
  gap: clamp(20px, 3vw, 44px);
  overflow-x: auto;
  scrollbar-width: none;
}
.tabs a {
  flex: none;
}
.filters {
  gap: 4px 20px;
}
</style>
