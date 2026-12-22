<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink, useRoute, useRouter, type LocationQueryRaw } from "vue-router";
import { listCourses, type CourseSummary } from "@/api/courses";
import { coverOf } from "@/lib/coursePhotos";
import { listFreePosts, type FreePostSummary } from "@/api/freePosts";
import { toApiError } from "@/api/http";
import { listPlacePosts, type PlacePostSummary } from "@/api/placePosts";
import { CATEGORY_LABELS, type Category, type Page } from "@/api/types";
import EntryCard from "@/components/EntryCard.vue";
import LoadState from "@/components/LoadState.vue";
import PagerNav from "@/components/PagerNav.vue";
import AreaTabs from "@/components/AreaTabs.vue";
import TabNav from "@/components/TabNav.vue";
import PlaceMapView from "./PlaceMapView.vue";
import { SIDO, readArea } from "@/constants/sido";

type Tab = "course" | "place" | "free";
type Result =
  | { tab: "course"; page: Page<CourseSummary> }
  | { tab: "place"; page: Page<PlacePostSummary> }
  | { tab: "free"; page: Page<FreePostSummary> };

const TABS: { tab: Tab; label: string; write: string }[] = [
  { tab: "course", label: "길 추천", write: "course-maker" },
  { tab: "place", label: "장소 추천", write: "place-post-new" },
  { tab: "free", label: "자유", write: "free-post-new" },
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
const MAP_SIZE = 50;
/** 장소 추천 탭을 목록 대신 지도로 본다. */
const mapView = computed(() => tab.value === "place" && route.query.view === "map");
const sort = computed<"latest" | "score">(() =>
  route.query.sort === "score" ? "score" : "latest",
);

const keyword = ref("");
const result = ref<Result>();
const error = ref("");
/** 탭, 필터, 쪽을 바꾼 뒤 새 목록을 불러오는 중. 그동안 이전 목록을 흐리게 남겨 화면 높이가 출렁이지 않게 한다. */
const loading = ref(false);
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
    loading.value = true;
    error.value = "";
    const pageNo = Number(q.page);
    const common = {
      page: Number.isSafeInteger(pageNo) && pageNo > 0 ? pageNo : 1,
      keyword: keyword.value || undefined,
      sidoCode: readArea(q).sidoCode,
    };
    const controller = new AbortController();
    cleanup(() => controller.abort());
    const signal = controller.signal;
    try {
      let next: Result;
      if (tab.value === "course") {
        next = { tab: "course", page: await listCourses({ ...common, sort: sort.value }, signal) };
      } else if (tab.value === "place") {
        // 지도 보기는 쪽을 나누지 않고 50개까지 한 번에 보여준다.
        const params = {
          ...common,
          ...(mapView.value && { page: 1, size: MAP_SIZE }),
          category: category.value,
          sort: sort.value,
        };
        next = { tab: "place", page: await listPlacePosts(params, signal) };
      } else {
        next = { tab: "free", page: await listFreePosts(common, signal) };
      }
      if (!signal.aborted) result.value = next;
    } catch (e) {
      if (!signal.aborted) error.value = toApiError(e)?.message ?? "목록을 불러오지 못했습니다.";
    } finally {
      if (!signal.aborted) loading.value = false;
    }
  },
  { immediate: true },
);

const tabItems = computed(() =>
  TABS.map((t) => ({
    key: t.tab,
    label: t.label,
    to: {
      path: route.path,
      query: { tab: t.tab, region: route.query.region, sido: route.query.sido },
    },
    active: t.tab === tab.value,
  })),
);
const categoryItems = computed(() => [
  { key: "", label: "전체", to: withQuery({ category: undefined }), active: !category.value },
  ...Object.entries(CATEGORY_LABELS).map(([code, label]) => ({
    key: code,
    label,
    to: withQuery({ category: code }),
    active: category.value === code,
  })),
]);
const sortItems = computed(() => [
  {
    key: "latest",
    label: "최신순",
    to: withQuery({ sort: undefined }),
    active: sort.value === "latest",
  },
  {
    key: "score",
    label: "인기순",
    to: withQuery({ sort: "score" }),
    active: sort.value === "score",
  },
]);
const viewItems = computed(() => [
  { key: "list", label: "목록", to: withQuery({ view: undefined }), active: !mapView.value },
  { key: "map", label: "지도", to: withQuery({ view: "map" }), active: mapView.value },
]);
const tags = (hashtags: string[]) => hashtags.map((t) => "#" + t).join(" ");
const day = (dateTime: string) => dateTime.slice(0, 10).replaceAll("-", ".");
</script>

<template>
  <!-- 홈의 구역과 같은 짜임. 먹선 아래 왼쪽에 제목과 어느 게시판인지, 오른쪽에 지역·검색·필터와 목록 -->
  <section class="section board">
    <header class="lede">
      <h1>게시판</h1>
      <p>여행자들이 나눈 길과 장소, 길 위의 이야기</p>
    </header>
    <TabNav class="kinds" kind="button" label="게시판 선택" :items="tabItems" />

    <AreaTabs class="areas" />

    <!-- 검색과 글쓰기 -->
    <div class="toolbar">
      <form class="search" @submit.prevent="search">
        <input
          v-model="keyword"
          type="search"
          aria-label="검색어"
          :placeholder="tab === 'course' ? '제목이나 해시태그로 검색' : '제목으로 검색'"
        />
        <button type="submit" class="quiet">검색</button>
      </form>
      <!-- 상단바의 ‘나만의 길 만들기’와 같은 먹선 네모 -->
      <RouterLink class="btn" :to="{ name: current.write }"
        >글쓰기
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 5v14M5 12h14" /></svg
      ></RouterLink>
    </div>

    <!-- 목록을 거르는 선택지: 분류, 정렬, 보기 방식 -->
    <div v-if="tab !== 'free'" class="facets">
      <span v-if="tab === 'place'" class="group">
        <span class="label">분류</span>
        <TabNav label="분류 선택" kind="filter" :items="categoryItems" />
      </span>
      <span class="group">
        <span class="label">정렬</span>
        <TabNav label="정렬" kind="filter" :items="sortItems" />
      </span>
      <span v-if="tab === 'place'" class="group">
        <span class="label">보기</span>
        <TabNav label="보기 방식" kind="filter" :items="viewItems" />
      </span>
    </div>

    <LoadState
      :loading="!result"
      :error="error"
      loading-text="목록을 불러오는 중…"
      empty-text="표시할 글이 없습니다."
      :empty="result?.page.items.length === 0"
      @retry="retry++"
    >
      <div v-if="result" class="results" :aria-busy="loading">
        <template v-if="result.tab === 'course'">
          <EntryCard
            v-for="course in result.page.items"
            :key="course.courseId"
            :to="{ name: 'course-detail', params: { id: course.courseId } }"
            :title="course.title"
            :chips="[SIDO[course.sidoCode], tags(course.hashtags)].filter(Boolean)"
            :lines="[
              `장소 ${course.items.length}곳 · 좋아요 ${course.likeCount} · ${course.author.nickname} · ${day(course.createdAt)}`,
            ]"
            :image="coverOf(course)"
          />
        </template>
        <PlaceMapView
          v-else-if="result.tab === 'place' && mapView"
          :posts="result.page.items"
          :total-count="result.page.totalCount"
        />
        <template v-else-if="result.tab === 'place'">
          <EntryCard
            v-for="post in result.page.items"
            :key="post.postId"
            :to="{ name: 'place-post-detail', params: { id: post.postId } }"
            :title="post.title"
            :chips="[CATEGORY_LABELS[post.category], SIDO[post.sidoCode]]"
            :lines="[
              `${post.placeName} · 좋아요 ${post.likeCount} · ${post.author.nickname} · ${day(post.createdAt)}`,
            ]"
            :image="post.imageUrl"
          />
        </template>
        <template v-else>
          <EntryCard
            v-for="post in result.page.items"
            :key="post.freePostId"
            :to="{ name: 'free-post-detail', params: { id: post.freePostId } }"
            :title="post.title"
            :chips="[SIDO[post.sidoCode]]"
            :lines="[`${post.author.nickname} · ${day(post.createdAt)}`]"
          />
        </template>
        <PagerNav
          v-if="!mapView"
          class="pager"
          :page="result.page.page"
          :size="result.page.size"
          :total-count="result.page.totalCount"
        />
      </div>
    </LoadState>
  </section>
</template>

<style scoped>
/* 홈의 히어로처럼 먹선이 상단바 바로 아래에 붙는다 */
.board {
  margin-block: 0 64px;
}
h1 {
  margin: 0;
}
/* 시·도 줄이 없는 권역에서도 그 자리를 비워 두어, 권역을 바꿀 때 아래가 오르내리지 않게 한다 */
.areas {
  grid-template-rows: auto 28px;
}
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}
/* 검색칸: 틀 없이 먹선 밑줄 하나 */
.search {
  display: flex;
  flex: 1;
  max-width: 420px;
  border-bottom: 1px solid var(--color-rule);
}
.search input {
  flex: 1;
  /* 밑줄까지 더해 옆의 버튼과 같은 40px */
  height: 39px;
  min-height: 0;
  padding-block: 0;
  padding-left: 0;
  border: 0;
  background: none;
}
.search button {
  flex: none;
}
/* 네모난 초점 테두리 대신 밑줄을 황토색으로 굵게 */
.search input:focus-visible {
  outline: none;
}
.search:focus-within {
  border-bottom-color: var(--color-focus-ring);
  box-shadow: 0 1px 0 var(--color-focus-ring);
}
/* 필터 묶음마다 앞에 무엇을 고르는지 적는다 */
.facets {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 36px;
}
.group {
  display: flex;
  align-items: baseline;
  gap: 14px;
}
.group > .label {
  color: var(--color-text-muted);
}
.results {
  display: grid;
  transition: opacity 0.3s ease;
}
.results[aria-busy="true"] {
  opacity: 0.45;
}
.pager {
  margin-top: 28px;
}
/* 넓은 화면: 윗줄은 제목과 지역 탭의 글줄을 맞추고, 아랫줄은 게시판 버튼과 검색 줄의 가운데를 맞춘다 */
@media (min-width: 1101px) {
  .lede,
  .areas {
    align-self: baseline;
  }
  .board > .kinds {
    grid-row: 2;
    grid-column: 1;
    align-self: center;
  }
}
</style>
