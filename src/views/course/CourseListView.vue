<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute, useRouter, RouterLink } from "vue-router";
import { listCourses, type CourseSummary } from "@/api/courses";
import type { Page } from "@/api/types";
import { toApiError } from "@/api/http";
import { SIDO, type SidoCode } from "@/constants/sido";
import SidoTabs from "@/components/SidoTabs.vue";
import ScreenStub from "@/components/ScreenStub.vue";

const route = useRoute();
const router = useRouter();
const isCourse = computed(() => !route.query.tab || route.query.tab === "course");
const keyword = ref("");
const results = ref<Page<CourseSummary>>();
const error = ref("");
const retry = ref(0);
function search() {
  router.push({
    path: route.path,
    query: { ...route.query, keyword: keyword.value.trim() || undefined, page: undefined },
  });
}
watch(
  [() => route.query, retry],
  async ([q], _, cleanup) => {
    if (!isCourse.value) return;
    keyword.value = typeof q.keyword === "string" ? q.keyword : "";
    results.value = undefined;
    error.value = "";
    const page = Number(q.page);
    const controller = new AbortController();
    cleanup(() => controller.abort());
    try {
      const data = await listCourses(
        {
          page: Number.isSafeInteger(page) && page > 0 ? page : 1,
          keyword: keyword.value || undefined,
          sidoCode:
            typeof q.sido === "string" && Object.keys(SIDO).includes(q.sido)
              ? (q.sido as SidoCode)
              : undefined,
          sort: q.sort === "score" ? "score" : "latest",
        },
        controller.signal,
      );
      if (!controller.signal.aborted) results.value = data;
    } catch (e) {
      if (!controller.signal.aborted)
        error.value = toApiError(e)?.message ?? "목록을 불러오지 못했습니다.";
    }
  },
  { immediate: true },
);
</script>

<template>
  <section v-if="isCourse" class="wrap courses">
    <header class="row">
      <h1>길 추천</h1>
      <RouterLink to="/course-maker" class="btn pri">길 만들기</RouterLink>
    </header>
    <SidoTabs />
    <form class="row" @submit.prevent="search">
      <input
        type="search"
        v-model="keyword"
        aria-label="길 검색"
        placeholder="제목 또는 해시태그"
      />
      <button>검색</button>
      <RouterLink
        :to="{
          path: route.path,
          query: {
            ...route.query,
            sort: route.query.sort === 'score' ? undefined : 'score',
            page: undefined,
          },
        }"
        >{{ route.query.sort === "score" ? "최신순으로 보기" : "인기순으로 보기" }}</RouterLink
      >
    </form>
    <div v-if="error" role="alert">{{ error }} <button @click="retry++">다시 시도</button></div>
    <p v-else-if="!results" role="status">길을 불러오는 중…</p>
    <template v-else>
      <p v-if="!results.items.length">표시할 길이 없습니다.</p>
      <RouterLink
        class="card entry"
        v-for="course in results.items"
        :key="course.courseId"
        :to="{ name: 'course-detail', params: { id: course.courseId } }"
      >
        <span class="chip">{{ SIDO[course.sidoCode] }}</span>
        <strong>{{ course.title }}</strong>
        <p>{{ course.items.map((p) => p.placeName).join(" → ") }}</p>
        <span class="muted"
          >{{ course.author.nickname }} · {{ course.createdAt.slice(0, 10) }} · 조회
          {{ course.viewCount }} · 좋아요 {{ course.likeCount }}</span
        >
      </RouterLink>
      <nav
        v-if="results.page > 1 || results.totalCount > results.size"
        class="row"
        aria-label="길 목록 페이지"
      >
        <RouterLink
          v-if="results.page > 1"
          :to="{ path: route.path, query: { ...route.query, page: results.page - 1 } }"
          >이전</RouterLink
        >
        <span>{{ results.page }}쪽</span>
        <RouterLink
          v-if="results.page * results.size < results.totalCount"
          :to="{ path: route.path, query: { ...route.query, page: results.page + 1 } }"
          >다음</RouterLink
        >
      </nav>
    </template>
  </section>
  <ScreenStub v-else id="SCR-04" title="게시판" />
</template>

<style scoped>
.courses {
  padding-block: 32px;
}
header {
  justify-content: space-between;
  margin-bottom: 22px;
}
h1 {
  margin: 0;
}
form {
  margin-block: 20px;
}
input {
  flex: 1;
  min-width: 155px;
}
.entry {
  display: block;
  text-decoration: none;
  color: var(--ink);
  overflow-wrap: anywhere;
  margin-bottom: 12px;
}
.entry:hover {
  border-color: var(--ind);
}
strong {
  font-size: 19px;
  margin-left: 10px;
}
p {
  margin: 8px 0;
}
nav.row {
  justify-content: center;
}
</style>
