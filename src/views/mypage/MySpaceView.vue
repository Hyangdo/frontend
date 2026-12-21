<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { listCourses, type CourseSummary } from "@/api/courses";
import { listFreePosts, type FreePostSummary } from "@/api/freePosts";
import { toApiError } from "@/api/http";
import { listPlacePosts, type PlacePostSummary } from "@/api/placePosts";
import { CATEGORY_LABELS, type Page } from "@/api/types";
import { SIDO } from "@/constants/sido";

type Tab = "course" | "place" | "free";
type Result =
  | { tab: "course"; page: Page<CourseSummary> }
  | { tab: "place"; page: Page<PlacePostSummary> }
  | { tab: "free"; page: Page<FreePostSummary> };

const TABS: { tab: Tab; label: string }[] = [
  { tab: "course", label: "내가 작성한 길" },
  { tab: "place", label: "내가 작성한 장소" },
  { tab: "free", label: "내가 작성한 게시글" },
];

const route = useRoute();

const tab = computed<Tab>(() =>
  route.query.tab === "place" || route.query.tab === "free" ? route.query.tab : "course",
);

const result = ref<Result>();
const error = ref("");
const retry = ref(0);

watch(
  [() => route.query, retry],
  async ([q], _, cleanup) => {
    result.value = undefined;
    error.value = "";
    const pageNo = Number(q.page);
    const params = { page: Number.isSafeInteger(pageNo) && pageNo > 0 ? pageNo : 1, mine: true };
    const controller = new AbortController();
    cleanup(() => controller.abort());
    const signal = controller.signal;
    try {
      let next: Result;
      if (tab.value === "course") {
        next = { tab: "course", page: await listCourses(params, signal) };
      } else if (tab.value === "place") {
        next = { tab: "place", page: await listPlacePosts(params, signal) };
      } else {
        next = { tab: "free", page: await listFreePosts(params, signal) };
      }
      if (!signal.aborted) result.value = next;
    } catch (e) {
      if (!signal.aborted) error.value = toApiError(e)?.message ?? "목록을 불러오지 못했습니다.";
    }
  },
  { immediate: true },
);
</script>

<template>
  <section class="wrap my-space">
    <header class="row head">
      <h1>나의 공간</h1>
      <RouterLink class="btn" :to="{ name: 'my-info' }">내 정보</RouterLink>
    </header>

    <nav class="row tabs" aria-label="내가 작성한 글 선택">
      <RouterLink
        v-for="t in TABS"
        :key="t.tab"
        :to="{ path: route.path, query: { tab: t.tab } }"
        :aria-current="t.tab === tab ? 'page' : undefined"
        >{{ t.label }}</RouterLink
      >
    </nav>

    <div v-if="error">
      <p role="alert">{{ error }}</p>
      <button type="button" @click="retry++">다시 시도</button>
    </div>
    <p v-else-if="!result" role="status">목록을 불러오는 중…</p>
    <template v-else>
      <p v-if="result.page.items.length === 0" class="muted">아직 작성한 글이 없습니다.</p>

      <template v-if="result.tab === 'course'">
        <RouterLink
          v-for="course in result.page.items"
          :key="course.courseId"
          class="card entry"
          :to="{ name: 'course-detail', params: { id: course.courseId } }"
        >
          <span class="row">
            <span class="chip">{{
              course.visibility === "PRIVATE" ? "나만 보기" : "전체 공개"
            }}</span>
            <span class="chip">{{ SIDO[course.sidoCode] }}</span>
            <strong>{{ course.title }}</strong>
          </span>
          <span v-if="course.hashtags.length" class="muted">
            {{ course.hashtags.map((t) => "#" + t).join(" ") }}
          </span>
          <span class="muted"
            >장소 {{ course.items.length }}곳 · 좋아요 {{ course.likeCount }} ·
            {{ course.createdAt.slice(0, 10) }}</span
          >
        </RouterLink>
      </template>

      <template v-else-if="result.tab === 'place'">
        <RouterLink
          v-for="post in result.page.items"
          :key="post.postId"
          class="card entry"
          :to="{ name: 'place-post-detail', params: { id: post.postId } }"
        >
          <span class="row">
            <span class="chip">{{ CATEGORY_LABELS[post.category] }}</span>
            <span class="chip">{{ SIDO[post.sidoCode] }}</span>
            <strong>{{ post.title }}</strong>
          </span>
          <span class="muted"
            >{{ post.placeName }} · 좋아요 {{ post.likeCount }} ·
            {{ post.createdAt.slice(0, 10) }}</span
          >
        </RouterLink>
      </template>

      <template v-else>
        <RouterLink
          v-for="post in result.page.items"
          :key="post.freePostId"
          class="card entry"
          :to="{ name: 'free-post-detail', params: { id: post.freePostId } }"
        >
          <span class="row">
            <span class="chip">{{ SIDO[post.sidoCode] }}</span>
            <strong>{{ post.title }}</strong>
          </span>
          <span class="muted">{{ post.createdAt.slice(0, 10) }}</span>
        </RouterLink>
      </template>

      <nav
        v-if="result.page.page > 1 || result.page.page * result.page.size < result.page.totalCount"
        class="row pager"
        aria-label="페이지"
      >
        <RouterLink
          v-if="result.page.page > 1"
          :to="{ path: route.path, query: { ...route.query, page: result.page.page - 1 } }"
          >← 이전</RouterLink
        >
        <span>{{ result.page.page }}쪽</span>
        <RouterLink
          v-if="result.page.page * result.page.size < result.page.totalCount"
          :to="{ path: route.path, query: { ...route.query, page: result.page.page + 1 } }"
          >다음 →</RouterLink
        >
      </nav>
    </template>
  </section>
</template>

<style scoped>
.my-space {
  display: grid;
  gap: 16px;
  padding-block: 32px 64px;
}
.head {
  justify-content: space-between;
}
.tabs a {
  padding: 8px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--card);
  color: var(--ink);
  font-weight: 700;
  text-decoration: none;
}
.tabs a[aria-current] {
  background: var(--indbg);
  border-color: var(--indbg);
  color: white;
}
.entry {
  display: grid;
  gap: 6px;
  color: var(--ink);
  text-decoration: none;
  overflow-wrap: anywhere;
}
.entry:hover {
  border-color: var(--ind);
}
strong {
  font-size: 19px;
}
.pager {
  justify-content: center;
}
[role="alert"] {
  color: var(--acc);
}
</style>
