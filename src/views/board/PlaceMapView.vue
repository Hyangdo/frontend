<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import type { PlacePostSummary } from "@/api/placePosts";
import { CATEGORY_LABELS } from "@/api/types";
import KakaoMap from "@/components/KakaoMap.vue";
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
    <KakaoMap :center="posts[0]!" :points="[]" :markers="markers" @pick="selectedId = $event" />
    <aside v-if="selected" class="card preview" aria-live="polite">
      <span class="row">
        <span class="chip">{{ CATEGORY_LABELS[selected.category] }}</span>
        <span class="chip">{{ SIDO[selected.sidoCode] }}</span>
      </span>
      <strong>{{ selected.title }}</strong>
      <span class="muted"
        >{{ selected.placeName }} · 좋아요 {{ selected.likeCount }} ·
        {{ selected.author.nickname }}</span
      >
      <p>{{ selected.summary }}</p>
      <span class="row">
        <RouterLink class="btn" :to="{ name: 'place-post-detail', params: { id: selected.postId } }"
          >자세히 보기</RouterLink
        >
        <RouterLink
          class="btn pri"
          :to="{ name: 'course-maker', query: { placePostId: selected.postId } }"
          >내 길에 담기</RouterLink
        >
        <a :href="kakaoRouteUrl(selected.placeName, selected)" target="_blank" rel="noopener"
          >길찾기</a
        >
      </span>
    </aside>
    <p v-else class="muted">
      핀을 누르면 추천 글을 볼 수 있습니다. 지금 {{ posts.length }}곳이 보입니다.
    </p>
    <p v-if="totalCount > posts.length" class="muted">
      전체 {{ totalCount }}곳 중 {{ posts.length }}곳만 표시합니다. 분류나 시·도를 골라 좁혀 보세요.
    </p>
  </div>
</template>

<style scoped>
.place-map {
  display: grid;
  gap: 12px;
  --map-height: clamp(360px, 60vh, 640px);
}
.preview {
  display: grid;
  gap: 8px;
  overflow-wrap: anywhere;
}
strong {
  font-size: var(--text-lg);
}
p {
  margin: 0;
}
</style>
