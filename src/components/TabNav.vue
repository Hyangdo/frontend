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
      :class="{ pill: kind === 'filter' }"
      :to="item.to"
      :aria-current="item.active ? (kind === 'tab' ? 'page' : 'true') : undefined"
      >{{ item.label }}</RouterLink
    >
  </nav>
</template>

<style scoped>
/* 화면을 바꾸는 탭은 밑줄 탭. 필터는 main.css의 .pill */
.tabs {
  flex-wrap: nowrap;
  gap: 20px;
  overflow-x: auto;
  scrollbar-width: none;
  box-shadow: inset 0 -1px 0 var(--color-border);
}
.filters {
  gap: 6px;
}
.tabs a {
  flex: none;
  padding: 10px 2px;
  border-bottom: 3px solid transparent;
  color: var(--color-text-muted);
  font-size: var(--text-lg);
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
}
.tabs a:hover {
  color: var(--color-text);
}
.tabs a[aria-current] {
  border-bottom-color: var(--color-selected-border);
  color: var(--color-text);
}
</style>
