<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from "vue-router";
import ArrowIcon from "@/components/ArrowIcon.vue";

// 목록의 글 한 건. 라벨(분류, 시·도 등), 명조 제목, 덧붙이는 줄들로 이루어진다. 사진이 있으면 오른쪽에 보여준다.
// 카드 틀 없이 위의 얇은 선으로 나눈다(홈의 ‘길 위의 이야기’와 같은 말투).
defineProps<{
  to: RouteLocationRaw;
  title: string;
  chips: string[];
  /** 제목 아래에 고정폭 라벨로 보여줄 줄. 빈 문자열은 건너뛴다. */
  lines: string[];
  image?: string;
}>();
</script>

<template>
  <RouterLink class="entry" :to="to">
    <span class="text">
      <span v-if="chips.length" class="label">{{ chips.join(" · ") }}</span>
      <strong>{{ title }}<ArrowIcon /></strong>
      <template v-for="line in lines" :key="line">
        <span v-if="line" class="label">{{ line }}</span>
      </template>
    </span>
    <!-- 꾸밈 사진이라 읽어 주지 않는다. 못 불러오면 자리째 숨긴다. -->
    <span v-if="image" class="photo">
      <img
        :src="image"
        alt=""
        loading="lazy"
        @error="($event.target as HTMLImageElement).parentElement!.hidden = true"
      />
    </span>
  </RouterLink>
</template>

<style scoped>
.entry {
  display: flex;
  gap: 24px;
  padding: 16px 0;
  border-top: 1px solid var(--color-border);
  color: var(--color-text);
  text-decoration: none;
}
.text {
  display: grid;
  flex: 1;
  align-content: center;
  gap: 4px;
  overflow-wrap: anywhere;
  word-break: keep-all;
}
.label {
  white-space: normal;
}
strong {
  font-family: var(--font-display);
  font-size: var(--text-lg);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.35;
}
/* 화살표는 흐리다가 가리키면 먹색 */
svg {
  margin-left: 8px;
  color: var(--color-text-muted);
  vertical-align: -1px;
  transition:
    transform 0.3s var(--ease-out),
    color 0.3s ease;
}
.entry:hover svg {
  color: var(--color-text);
}
/* 사진은 글 높이에 맞춘다. 사진이 있든 없든 행 높이가 같다 */
.photo {
  position: relative;
  flex: none;
  width: 128px;
  overflow: hidden;
}
.photo[hidden] {
  display: none;
}
img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: var(--filter-photo);
  transition: transform 0.6s var(--ease-out);
}
.entry:hover img {
  transform: scale(1.03);
}
@media (max-width: 800px) {
  .entry {
    gap: 16px;
  }
  .photo {
    width: 96px;
  }
}
</style>
