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
      :to="item.to"
      :aria-current="item.active ? (kind === 'tab' ? 'page' : 'true') : undefined"
      >{{ item.label }}</RouterLink
    >
  </nav>
</template>

<style scoped>
a {
  padding: 8px 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text);
  text-decoration: none;
}
.tabs a {
  font-weight: 700;
}
a[aria-current] {
  background: var(--color-action-primary);
  border-color: var(--color-action-primary);
  color: var(--color-on-action-primary);
}
</style>
