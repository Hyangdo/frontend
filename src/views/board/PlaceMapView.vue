<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import type { PlacePostSummary } from "@/api/placePosts";
import { CATEGORY_LABELS } from "@/api/types";
import ArrowIcon from "@/components/ArrowIcon.vue";
import BaseMap from "@/components/BaseMap.vue";
import { SIDO } from "@/constants/sido";
import { kakaoRouteUrl } from "@/lib/kakaoLinks";

// 장소 추천 글을 지도의 이름 핀으로 보여준다. 핀을 누르면 그 글을 미리 본다.
const props = defineProps<{
  posts: PlacePostSummary[];
  /** 조건에 맞는 글 전체 수. 지도에는 그중 앞의 일부만 보인다. */
  totalCount: number;
}>();

const selectedId = ref<number>();
const selected = computed(() => props.posts.find((p) => p.postId === selectedId.value));
const markers = computed(() =>
  props.posts.map((p) => ({
    key: p.postId,
    lat: p.lat,
    lng: p.lng,
    label: p.placeName,
    active: p.postId === selectedId.value,
  })),
);

// 목록이 바뀌면 고른 글이 없을 수 있다.
watch(
  () => props.posts,
  () => {
    if (!selected.value) selectedId.value = undefined;
  },
);
</script>

<template>
  <div v-if="posts.length" class="place-map">
    <div class="map">
      <BaseMap :center="posts[0]!" :points="[]" :markers="markers" @pick="selectedId = $event" />
    </div>
    <!-- 고른 핀의 글: 카드 없이 얇은 선 사이에. 목록의 줄과 같은 말투(라벨, 명조 제목, 덧붙임 줄, 사진) -->
    <aside v-if="selected" class="preview" aria-live="polite">
      <span class="text">
        <span class="label"
          >{{ CATEGORY_LABELS[selected.category] }} · {{ SIDO[selected.sidoCode] }}</span
        >
        <strong>{{ selected.title }}</strong>
        <span class="label"
          >{{ selected.placeName }} · 좋아요 {{ selected.likeCount }} ·
          {{ selected.author.nickname }}</span
        >
        <p v-if="selected.summary">{{ selected.summary }}</p>
        <span class="row links">
          <RouterLink
            class="btn"
            :to="{ name: 'place-post-detail', params: { id: selected.postId } }"
            >자세히 보기 <ArrowIcon
          /></RouterLink>
          <RouterLink
            class="btn"
            :to="{ name: 'course-maker', query: { placePostId: selected.postId } }"
            >내 길에 담기
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" /></svg
          ></RouterLink>
          <a
            class="label route"
            :href="kakaoRouteUrl(selected.placeName, selected)"
            target="_blank"
            rel="noopener"
            >길찾기 <ArrowIcon
          /></a>
        </span>
      </span>
      <img
        v-if="selected.imageUrl"
        :key="selected.imageUrl"
        :src="selected.imageUrl"
        alt=""
        @error="($event.target as HTMLImageElement).hidden = true"
      />
    </aside>
    <p v-else class="label hint">
      핀을 누르면 추천 글을 볼 수 있습니다 · 지금 {{ posts.length }}곳이 보입니다
    </p>
    <p v-if="totalCount > posts.length" class="label hint">
      전체 {{ totalCount }}곳 중 {{ posts.length }}곳만 표시합니다. 분류나 시·도를 골라 좁혀 보세요.
    </p>
  </div>
</template>

<style scoped>
.place-map {
  display: grid;
  gap: 12px;
  padding-top: 16px;
  border-top: 1px solid var(--color-border);
  --map-height: clamp(360px, 60vh, 640px);
}
.map {
  position: relative;
}
/* 다른 지도처럼 빛바랜 색에 종이 결 */
.map :deep(canvas) {
  filter: sepia(0.16) saturate(0.88) contrast(0.96);
}
.map::after {
  position: absolute;
  inset: 0;
  background: var(--grain);
  content: "";
  pointer-events: none;
}
.preview {
  display: flex;
  gap: 24px;
  padding: 16px 0;
  border-block: 1px solid var(--color-border);
  overflow-wrap: anywhere;
  word-break: keep-all;
}
.text {
  display: grid;
  flex: 1;
  justify-items: start;
  gap: 4px;
}
.label {
  white-space: normal;
}
strong {
  font-family: var(--font-display);
  font-size: var(--text-xl);
  letter-spacing: -0.02em;
  line-height: 1.35;
}
p {
  margin: 0;
}
.preview p {
  max-width: 40em;
  margin-top: 4px;
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}
.links {
  gap: 8px;
  margin-top: 12px;
}
.route {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: 8px;
  color: var(--color-text-muted);
}
.route:hover {
  color: var(--color-text);
}
.route svg {
  width: 13px;
  height: 13px;
}
img {
  flex: none;
  align-self: start;
  width: clamp(120px, 24%, 240px);
  aspect-ratio: 3 / 2;
  object-fit: cover;
  filter: var(--filter-photo);
}
.hint {
  color: var(--color-text-muted);
}
@media (max-width: 800px) {
  .preview {
    gap: 16px;
  }
  img {
    width: 96px;
  }
}
</style>
