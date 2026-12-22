<script setup lang="ts">
import { ref, watch } from "vue";
import { RouterLink } from "vue-router";
import { listPlacePosts, type PlacePostSummary } from "@/api/placePosts";
import { CATEGORY_LABELS } from "@/api/types";
import { SIDO, type SidoCode } from "@/constants/sido";
import type { Point } from "@/lib/kakaoMaps";

// 길 만들기에서 고른 시·도의 인기 장소 추천 글. 누르면 선택한 일차에 담는다.
const props = defineProps<{ sidoCode?: SidoCode; added: Point[]; full: boolean; day: number }>();
const emit = defineEmits<{ add: [post: PlacePostSummary] }>();

const SIZE = 10;
const posts = ref<PlacePostSummary[]>();
const total = ref(0);
const page = ref(1);
const loadingMore = ref(false);
const failed = ref(false);

async function loadMore() {
  if (!props.sidoCode || loadingMore.value) return;
  loadingMore.value = true;
  try {
    const next = await listPlacePosts({
      sidoCode: props.sidoCode,
      sort: "score",
      size: SIZE,
      page: page.value + 1,
    });
    posts.value = [...(posts.value ?? []), ...next.items];
    total.value = next.totalCount;
    page.value += 1;
  } catch {
    // 더 보기에 실패해도 이미 보이는 목록은 그대로 둔다.
  } finally {
    loadingMore.value = false;
  }
}

watch(
  () => props.sidoCode,
  async (code, _, cleanup) => {
    posts.value = undefined;
    failed.value = false;
    if (!code) return;
    const controller = new AbortController();
    cleanup(() => controller.abort());
    try {
      const result = await listPlacePosts(
        { sidoCode: code, sort: "score", size: SIZE },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      posts.value = result.items;
      total.value = result.totalCount;
      page.value = 1;
    } catch {
      if (!controller.signal.aborted) failed.value = true;
    }
  },
  { immediate: true },
);

function isAdded(post: PlacePostSummary) {
  return props.added.some((p) => p.lat === post.lat && p.lng === post.lng);
}
</script>

<template>
  <section v-if="sidoCode" class="recommended" aria-label="추천 장소">
    <h2>{{ SIDO[sidoCode] }}의 추천 장소</h2>
    <p v-if="failed" class="muted">추천 장소를 불러오지 못했습니다.</p>
    <p v-else-if="!posts" class="muted" role="status">추천 장소를 불러오는 중…</p>
    <p v-else-if="posts.length === 0" class="muted">이 시·도에는 아직 장소 추천 글이 없습니다.</p>
    <ul v-else>
      <li v-for="post in posts" :key="post.postId" class="card">
        <span class="chip">{{ CATEGORY_LABELS[post.category] }}</span>
        <strong>{{ post.placeName }}</strong>
        <RouterLink
          class="muted"
          target="_blank"
          :to="{ name: 'place-post-detail', params: { id: post.postId } }"
          >{{ post.title }}</RouterLink
        >
        <button type="button" :disabled="full || isAdded(post)" @click="emit('add', post)">
          {{ isAdded(post) ? "담김" : `${day}일차에 담기` }}
        </button>
      </li>
    </ul>
    <button
      v-if="posts && posts.length < total"
      type="button"
      class="more"
      :disabled="loadingMore"
      @click="loadMore"
    >
      추천 장소 더 보기
    </button>
  </section>
</template>

<style scoped>
.recommended {
  margin-top: 28px;
}
h2 {
  margin: 0 0 12px;
}
ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  display: grid;
  justify-items: start;
  gap: 6px;
  overflow-wrap: anywhere;
}
.more {
  margin-top: 12px;
}
li button {
  width: 100%;
  margin-top: 4px;
}
</style>
