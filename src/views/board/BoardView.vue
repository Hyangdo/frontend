<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink, useRoute, useRouter, type LocationQueryRaw } from "vue-router";
import { listCourses, type CourseSummary } from "@/api/courses";
import { listFreePosts, type FreePostSummary } from "@/api/freePosts";
import { toApiError } from "@/api/http";
import { listPlacePosts, type PlacePostSummary } from "@/api/placePosts";
import { CATEGORY_LABELS, type Category, type Page } from "@/api/types";
import SidoTabs from "@/components/SidoTabs.vue";
import { SIDO, type SidoCode } from "@/constants/sido";

type Tab = "course" | "place" | "free";
type Result =
  | { tab: "course"; page: Page<CourseSummary> }
  | { tab: "place"; page: Page<PlacePostSummary> }
  | { tab: "free"; page: Page<FreePostSummary> };

const TABS: { tab: Tab; label: string; write: string }[] = [
  { tab: "course", label: "길 추천 게시판", write: "course-maker" },
  { tab: "place", label: "장소 추천 게시판", write: "place-post-new" },
  { tab: "free", label: "자유 게시판", write: "free-post-new" },
];

const route = useRoute();
const router = useRouter();

const tab = computed<Tab>(() =>
  route.query.tab === "place" || route.query.tab === "free" ? route.query.tab : "course",
);
const current = computed(() => TABS.find((t) => t.tab === tab.value)!);
const category = computed(() => {
  const value = route.query.category;
  return typeof value === "string" && value in CATEGORY_LABELS ? (value as Category) : undefined;
});
const sort = computed<"latest" | "score">(() =>
  route.query.sort === "score" ? "score" : "latest",
);

const keyword = ref("");
const result = ref<Result>();
const error = ref("");
const retry = ref(0);

/** 지금 쿼리에 바꿀 값을 덮어쓴다. 필터가 바뀌면 첫 페이지로 돌아간다. */
function withQuery(next: LocationQueryRaw) {
  return { path: route.path, query: { ...route.query, page: undefined, ...next } };
}

function search() {
  void router.push(withQuery({ keyword: keyword.value.trim() || undefined }));
}

watch(
  [() => route.query, retry],
  async ([q], _, cleanup) => {
    keyword.value = typeof q.keyword === "string" ? q.keyword : "";
    result.value = undefined;
    error.value = "";
    const pageNo = Number(q.page);
    const common = {
      page: Number.isSafeInteger(pageNo) && pageNo > 0 ? pageNo : 1,
      keyword: keyword.value || undefined,
      sidoCode: typeof q.sido === "string" && q.sido in SIDO ? (q.sido as SidoCode) : undefined,
    };
    const controller = new AbortController();
    cleanup(() => controller.abort());
    const signal = controller.signal;
    try {
      let next: Result;
      if (tab.value === "course") {
        next = { tab: "course", page: await listCourses({ ...common, sort: sort.value }, signal) };
      } else if (tab.value === "place") {
        const params = { ...common, category: category.value, sort: sort.value };
        next = { tab: "place", page: await listPlacePosts(params, signal) };
      } else {
        next = { tab: "free", page: await listFreePosts(common, signal) };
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
  <section class="wrap board">
    <nav class="row tabs" aria-label="게시판 선택">
      <RouterLink
        v-for="t in TABS"
        :key="t.tab"
        :to="{ path: route.path, query: { tab: t.tab, sido: route.query.sido } }"
        :aria-current="t.tab === tab ? 'page' : undefined"
        >{{ t.label }}</RouterLink
      >
    </nav>

    <nav v-if="tab === 'place'" class="row filters" aria-label="분류 선택">
      <RouterLink
        :to="withQuery({ category: undefined })"
        :aria-current="!category ? 'true' : undefined"
        >전체</RouterLink
      >
      <RouterLink
        v-for="(label, code) in CATEGORY_LABELS"
        :key="code"
        :to="withQuery({ category: code })"
        :aria-current="category === code ? 'true' : undefined"
        >{{ label }}</RouterLink
      >
    </nav>

    <SidoTabs />

    <form class="row search" @submit.prevent="search">
      <input v-model="keyword" type="search" aria-label="검색어" placeholder="제목으로 검색" />
      <button type="submit">검색</button>
      <RouterLink
        v-if="tab !== 'free'"
        :to="withQuery({ sort: sort === 'score' ? undefined : 'score' })"
        >{{ sort === "score" ? "최신순으로 보기" : "인기순으로 보기" }}</RouterLink
      >
      <RouterLink class="btn pri" :to="{ name: current.write }">글쓰기</RouterLink>
    </form>

    <div v-if="error">
      <p role="alert">{{ error }}</p>
      <button type="button" @click="retry++">다시 시도</button>
    </div>
    <p v-else-if="!result" role="status">목록을 불러오는 중…</p>
    <template v-else>
      <p v-if="result.page.items.length === 0" class="muted">표시할 글이 없습니다.</p>

      <template v-if="result.tab === 'course'">
        <RouterLink
          v-for="course in result.page.items"
          :key="course.courseId"
          class="card entry"
          :to="{ name: 'course-detail', params: { id: course.courseId } }"
        >
          <span class="row">
            <span class="chip">{{ SIDO[course.sidoCode] }}</span>
            <strong>{{ course.title }}</strong>
          </span>
          <span v-if="course.hashtags.length" class="muted">
            {{ course.hashtags.map((t) => "#" + t).join(" ") }}
          </span>
          <span class="muted"
            >장소 {{ course.items.length }}곳 · 좋아요 {{ course.likeCount }} ·
            {{ course.author.nickname }} · {{ course.createdAt.slice(0, 10) }}</span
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
            >{{ post.placeName }} · 좋아요 {{ post.likeCount }} · {{ post.author.nickname }} ·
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
          <span class="muted">{{ post.author.nickname }} · {{ post.createdAt.slice(0, 10) }}</span>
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
.board {
  display: grid;
  gap: 16px;
  padding-block: 32px 64px;
}
.tabs a,
.filters a {
  padding: 8px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--card);
  color: var(--ink);
  text-decoration: none;
}
.tabs a {
  font-weight: 700;
}
.tabs a[aria-current],
.filters a[aria-current] {
  background: var(--indbg);
  border-color: var(--indbg);
  color: white;
}
.search input {
  flex: 1;
  min-width: 160px;
}
.search .btn {
  margin-left: auto;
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
