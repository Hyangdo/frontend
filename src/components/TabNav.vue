<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from "vue-router";

// 탭 링크 묶음. 주소가 바뀌는 탭(게시판, 랭킹, 나의 공간)과 필터(분류)에 쓴다.
withDefaults(
  defineProps<{
    label: string;
    items: { key: string; label: string; to: RouteLocationRaw; active: boolean }[];
    /** tab은 화면을 바꾸는 큰 탭, button은 그 화면에서 무엇을 볼지 고르는 붙은 버튼, filter는 목록을 거르는 선택지 */
    kind?: "tab" | "button" | "filter";
  }>(),
  { kind: "tab" },
);
const NAV = { tab: "tabs", button: "buttons", filter: "filters" };
const LINK = { tab: "tab", button: "btn", filter: "pill" };
</script>

<template>
  <nav class="row" :class="NAV[kind]" :aria-label="label">
    <RouterLink
      v-for="item in items"
      :key="item.key"
      :class="LINK[kind]"
      :to="item.to"
      :aria-current="item.active ? (kind === 'filter' ? 'true' : 'page') : undefined"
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
/* 붙은 먹선 버튼. 고른 쪽을 먹으로 채운다 */
.buttons {
  flex-wrap: nowrap;
  gap: 0;
}
.buttons .btn + .btn {
  margin-left: -1px;
}
.buttons [aria-current] {
  background: var(--color-text);
  color: var(--color-bg);
}
.filters {
  gap: 4px 20px;
}
</style>
