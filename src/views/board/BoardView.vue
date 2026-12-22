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
const MAP_SIZE = 50;
/** 장소 추천 탭을 목록 대신 지도로 본다. */
const mapView = computed(() => tab.value === "place" && route.query.view === "map");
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
const day = (dateTime: string) => dateTime.slice(0, 10);
</script>

<template>
  <section class="wrap board">
    <header class="page-head">
      <h1>게시판</h1>
      <RouterLink class="btn pri" :to="{ name: current.write }">글쓰기</RouterLink>
    </header>
    <TabNav label="게시판 선택" :items="tabItems" />

    <!-- 목록을 거르는 선택지 묶음 -->
    <div class="filter-group">
      <TabNav v-if="tab === 'place'" label="분류 선택" kind="filter" :items="categoryItems" />
      <AreaTabs />
    </div>

    <!-- 검색과 정렬, 보기 방식 -->
    <div class="row toolbar">
      <form class="row search" @submit.prevent="search">
        <input
          v-model="keyword"
          type="search"
          aria-label="검색어"
          :placeholder="tab === 'course' ? '제목이나 해시태그로 검색' : '제목으로 검색'"
        />
        <button type="submit">검색</button>
      </form>
      <TabNav v-if="tab !== 'free'" label="정렬" kind="filter" :items="sortItems" />
      <TabNav v-if="tab === 'place'" label="보기 방식" kind="filter" :items="viewItems" />
    </div>

    <LoadState
      :loading="!result"
      :error="error"
      loading-text="목록을 불러오는 중…"
      empty-text="표시할 글이 없습니다."
      :empty="result?.page.items.length === 0"
      @retry="retry++"
    >
      <template v-if="result">
        <template v-if="result.tab === 'course'">
          <EntryCard
            v-for="course in result.page.items"
            :key="course.courseId"
            :to="{ name: 'course-detail', params: { id: course.courseId } }"
            :title="course.title"
            :chips="[SIDO[course.sidoCode]]"
            :lines="[
              tags(course.hashtags),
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
          :page="result.page.page"
          :size="result.page.size"
          :total-count="result.page.totalCount"
        />
      </template>
    </LoadState>
  </section>
</template>

<style scoped>
.board {
  display: grid;
  gap: 16px;
  padding-block: 32px 64px;
}
.filter-group {
  display: grid;
  gap: 8px;
}
.search {
  flex: 1 1 280px;
  max-width: 480px;
  margin-right: auto;
  flex-wrap: nowrap;
}
.search input {
  flex: 1;
}
</style>
