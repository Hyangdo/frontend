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
  <!-- 홈의 구역과 같은 짜임. 먹선 아래 왼쪽에 제목과 설명, 오른쪽에 담을 수 있는 장소 목록 -->
  <section v-if="sidoCode" class="section recommended" aria-label="추천 장소">
    <header class="lede">
      <h2>{{ SIDO[sidoCode] }}의 추천 장소</h2>
      <p>여행자들이 올린 장소 추천 글에서 바로 담을 수 있어요</p>
    </header>
    <p v-if="failed" class="muted">추천 장소를 불러오지 못했습니다.</p>
    <p v-else-if="!posts" class="muted" role="status">추천 장소를 불러오는 중…</p>
    <p v-else-if="posts.length === 0" class="muted">이 시·도에는 아직 장소 추천 글이 없습니다.</p>
    <div v-else class="main">
      <ul>
        <li v-for="post in posts" :key="post.postId">
          <span class="text">
            <span class="label">{{ CATEGORY_LABELS[post.category] }}</span>
            <strong>{{ post.placeName }}</strong>
            <RouterLink
              class="muted"
              target="_blank"
              :to="{ name: 'place-post-detail', params: { id: post.postId } }"
              >{{ post.title }}</RouterLink
            >
          </span>
          <button type="button" :disabled="full || isAdded(post)" @click="emit('add', post)">
            {{ isAdded(post) ? "담김" : `${day}일차에 담기` }}
          </button>
        </li>
      </ul>
      <div v-if="posts.length < total">
        <button type="button" class="more" :disabled="loadingMore" @click="loadMore">
          추천 장소 더 보기
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.recommended {
  margin-top: var(--space-section);
  margin-bottom: 0;
}
h2,
p {
  margin: 0;
}
.main {
  display: grid;
  gap: 16px;
}
/* 두 단으로 나눈 줄 목록. 줄마다 왼쪽에 분류·이름·글 제목, 오른쪽 끝에 담기 버튼 */
ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
  gap: 0 32px;
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 12px 0;
  border-bottom: 1px solid var(--color-border);
  overflow-wrap: anywhere;
  word-break: keep-all;
}
.text {
  display: grid;
  gap: 2px;
}
strong {
  font-family: var(--font-display);
  font-size: var(--text-lg);
  letter-spacing: -0.02em;
  line-height: 1.35;
}
.text a {
  text-decoration: none;
}
.text a:hover {
  color: var(--color-text);
  text-decoration: underline;
}
li button {
  flex: none;
  min-height: 36px;
  padding: 0 12px;
}
</style>
