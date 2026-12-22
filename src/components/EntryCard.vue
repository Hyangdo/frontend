<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from "vue-router";

// 목록의 글 한 건. 칩(분류, 시·도 등), 제목, 덧붙이는 줄들로 이루어진다.
defineProps<{
  to: RouteLocationRaw;
  title: string;
  chips: string[];
  /** 제목 아래에 흐리게 보여줄 줄. 빈 문자열은 건너뛴다. */
  lines: string[];
}>();
</script>

<template>
  <RouterLink class="card entry" :to="to">
    <span class="row">
      <span v-for="chip in chips" :key="chip" class="chip">{{ chip }}</span>
      <strong>{{ title }}</strong>
    </span>
    <template v-for="line in lines" :key="line">
      <span v-if="line" class="muted">{{ line }}</span>
    </template>
  </RouterLink>
</template>

<style scoped>
.entry {
  display: grid;
  gap: 6px;
  color: var(--color-text);
  text-decoration: none;
  overflow-wrap: anywhere;
}
.entry:hover {
  border-color: var(--color-selected-border);
}
strong {
  font-size: var(--text-lg);
}
</style>
