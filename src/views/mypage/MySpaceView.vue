<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { listCourses, type CourseSummary } from "@/api/courses";
import { coverOf } from "@/lib/coursePhotos";
import { listFreePosts, type FreePostSummary } from "@/api/freePosts";
import { toApiError } from "@/api/http";
import { listPlacePosts, type PlacePostSummary } from "@/api/placePosts";
import { CATEGORY_LABELS, type Page } from "@/api/types";
import EntryCard from "@/components/EntryCard.vue";
import LoadState from "@/components/LoadState.vue";
import PagerNav from "@/components/PagerNav.vue";
import TabNav from "@/components/TabNav.vue";
import { SIDO } from "@/constants/sido";

type Tab = "course" | "place" | "free" | "liked-course" | "liked-place";
type Result =
  | { tab: "course"; page: Page<CourseSummary> }
  | { tab: "place"; page: Page<PlacePostSummary> }
  | { tab: "free"; page: Page<FreePostSummary> };

const TABS: { tab: Tab; label: string }[] = [
  { tab: "course", label: "내가 작성한 길" },
  { tab: "place", label: "내가 작성한 장소" },
  { tab: "free", label: "내가 작성한 게시글" },
  { tab: "liked-course", label: "좋아요한 길" },
  { tab: "liked-place", label: "좋아요한 장소" },
];

const route = useRoute();

const tab = computed<Tab>(() => TABS.find((t) => t.tab === route.query.tab)?.tab ?? "course");
/** 좋아요한 글 탭이다. 내가 쓴 글이 아니라 좋아요한 글을 보여준다. */
const liked = computed(() => tab.value.startsWith("liked-"));

const result = ref<Result>();
const error = ref("");
const retry = ref(0);

watch(
  [() => route.query, retry],
  async ([q], _, cleanup) => {
    result.value = undefined;
    error.value = "";
    const pageNo = Number(q.page);
    const params = {
      page: Number.isSafeInteger(pageNo) && pageNo > 0 ? pageNo : 1,
      ...(liked.value ? { liked: true } : { mine: true }),
    };
    const controller = new AbortController();
    cleanup(() => controller.abort());
    const signal = controller.signal;
    try {
      let next: Result;
      if (tab.value === "course" || tab.value === "liked-course") {
        next = { tab: "course", page: await listCourses(params, signal) };
      } else if (tab.value === "place" || tab.value === "liked-place") {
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

const tabItems = computed(() =>
  TABS.map((t) => ({
    key: t.tab,
    label: t.label,
    to: { path: route.path, query: { tab: t.tab } },
    active: t.tab === tab.value,
  })),
);
const tags = (hashtags: string[]) => hashtags.map((t) => "#" + t).join(" ");
const day = (dateTime: string) => dateTime.slice(0, 10);
/** 좋아요한 글은 남이 쓴 글이라 작성자를 덧붙인다. */
const by = (nickname: string) => (liked.value ? ` · ${nickname}` : "");
</script>

<template>
  <section class="wrap my-space">
    <header class="page-head">
      <h1>나의 공간</h1>
      <RouterLink class="btn" :to="{ name: 'my-info' }">내 정보</RouterLink>
    </header>

    <TabNav label="나의 글 선택" :items="tabItems" />

    <LoadState
      :loading="!result"
      :error="error"
      loading-text="목록을 불러오는 중…"
      :empty-text="liked ? '아직 좋아요한 글이 없습니다.' : '아직 작성한 글이 없습니다.'"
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
            :image="coverOf(course)"
            :chips="
              liked
                ? [SIDO[course.sidoCode]]
                : [
                    course.visibility === 'PRIVATE' ? '나만 보기' : '전체 공개',
                    SIDO[course.sidoCode],
                  ]
            "
            :lines="[
              tags(course.hashtags),
              `장소 ${course.items.length}곳 · 좋아요 ${course.likeCount}${by(course.author.nickname)} · ${day(course.createdAt)}`,
            ]"
          />
        </template>
        <template v-else-if="result.tab === 'place'">
          <EntryCard
            v-for="post in result.page.items"
            :key="post.postId"
            :to="{ name: 'place-post-detail', params: { id: post.postId } }"
            :title="post.title"
            :chips="[CATEGORY_LABELS[post.category], SIDO[post.sidoCode]]"
            :image="post.imageUrl"
            :lines="[
              `${post.placeName} · 좋아요 ${post.likeCount}${by(post.author.nickname)} · ${day(post.createdAt)}`,
            ]"
          />
        </template>
        <template v-else>
          <EntryCard
            v-for="post in result.page.items"
            :key="post.freePostId"
            :to="{ name: 'free-post-detail', params: { id: post.freePostId } }"
            :title="post.title"
            :chips="[SIDO[post.sidoCode]]"
            :lines="[day(post.createdAt)]"
          />
        </template>
        <PagerNav
          :page="result.page.page"
          :size="result.page.size"
          :total-count="result.page.totalCount"
        />
      </template>
    </LoadState>
  </section>
</template>

<style scoped>
.my-space {
  display: grid;
  gap: 16px;
  padding-block: 32px 64px;
}
</style>
