<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from "vue-router";

// 목록의 글 한 건. 칩(분류, 시·도 등), 제목, 덧붙이는 줄들로 이루어진다. 사진이 있으면 오른쪽에 작게 보여준다.
defineProps<{
  to: RouteLocationRaw;
  title: string;
  chips: string[];
  /** 제목 아래에 흐리게 보여줄 줄. 빈 문자열은 건너뛴다. */
  lines: string[];
  image?: string;
}>();
</script>

<template>
  <RouterLink class="card entry" :to="to">
    <span class="text">
      <span class="row">
        <span v-for="chip in chips" :key="chip" class="chip">{{ chip }}</span>
        <strong>{{ title }}</strong>
      </span>
      <template v-for="line in lines" :key="line">
        <span v-if="line" class="muted">{{ line }}</span>
      </template>
    </span>
    <!-- 꾸밈 사진이라 읽어 주지 않는다. 못 불러오면 숨긴다. -->
    <img
      v-if="image"
      :src="image"
      alt=""
      loading="lazy"
      @error="($event.target as HTMLImageElement).hidden = true"
    />
  </RouterLink>
</template>

<style scoped>
.entry {
  display: flex;
  align-items: center;
  gap: 16px;
  color: var(--color-text);
  text-decoration: none;
  overflow-wrap: anywhere;
}
.entry:hover {
  border-color: var(--color-selected-border);
}
.text {
  display: grid;
  flex: 1;
  gap: 6px;
}
img {
  flex: none;
  width: 104px;
  height: 70px;
  /* 카드 높이를 키우지 않게 위아래 여백 안으로 넣는다. */
  margin-block: -6px;
  border-radius: var(--radius-sm);
  object-fit: cover;
}
strong {
  font-size: var(--text-lg);
}
</style>
