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
import ArrowIcon from "@/components/ArrowIcon.vue";
import TabNav from "@/components/TabNav.vue";
import { SIDO } from "@/constants/sido";
import { useAuthStore } from "@/stores/auth";

type Tab = "course" | "place" | "free" | "liked-course" | "liked-place";
type Result =
  | { tab: "course"; page: Page<CourseSummary> }
  | { tab: "place"; page: Page<PlacePostSummary> }
  | { tab: "free"; page: Page<FreePostSummary> };

// 다섯 탭을 두 단계로 고른다. 먼저 내가 쓴 글이냐 좋아요한 글이냐, 그 안에서 길·장소·게시글.
const TABS: { tab: Tab; label: string }[] = [
  { tab: "course", label: "길" },
  { tab: "place", label: "장소" },
  { tab: "free", label: "게시글" },
  { tab: "liked-course", label: "길" },
  { tab: "liked-place", label: "장소" },
];

const route = useRoute();
const auth = useAuthStore();

const tab = computed<Tab>(() => TABS.find((t) => t.tab === route.query.tab)?.tab ?? "course");
/** 좋아요한 글 탭이다. 내가 쓴 글이 아니라 좋아요한 글을 보여준다. */
const liked = computed(() => tab.value.startsWith("liked-"));

const result = ref<Result>();
const error = ref("");
/** 탭이나 쪽을 바꾼 뒤 새 목록을 불러오는 중. 그동안 이전 목록을 흐리게 남겨 화면 높이가 출렁이지 않게 한다. */
const loading = ref(false);
const retry = ref(0);

watch(
  [() => route.query, retry],
  async ([q], _, cleanup) => {
    loading.value = true;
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
    } finally {
      if (!signal.aborted) loading.value = false;
    }
  },
  { immediate: true },
);

const groupItems = computed(() => [
  {
    key: "mine",
    label: "내가 쓴 글",
    // 좋아요한 장소를 보다가 넘어오면 내가 쓴 장소로
    to: { path: route.path, query: { tab: tab.value === "liked-place" ? "place" : "course" } },
    active: !liked.value,
  },
  {
    key: "liked",
    label: "좋아요한 글",
    to: {
      path: route.path,
      query: { tab: tab.value.endsWith("place") ? "liked-place" : "liked-course" },
    },
    active: liked.value,
  },
]);
const tabItems = computed(() =>
  TABS.filter((t) => t.tab.startsWith("liked-") === liked.value).map((t) => ({
    key: t.tab,
    label: t.label,
    to: { path: route.path, query: { tab: t.tab } },
    active: t.tab === tab.value,
  })),
);
const tags = (hashtags: string[]) => hashtags.map((t) => "#" + t).join(" ");
const day = (dateTime: string) => dateTime.slice(0, 10).replaceAll("-", ".");
/** 좋아요한 글은 남이 쓴 글이라 작성자를 덧붙인다. */
const by = (nickname: string) => (liked.value ? ` · ${nickname}` : "");
</script>

<template>
  <!-- 홈의 구역과 같은 짜임. 먹선 아래 왼쪽에 제목과 쓴 글·좋아요한 글 고르기, 오른쪽에 길·장소·게시글 탭과 목록 -->
  <section class="section my-space">
    <header class="lede">
      <h1>나의 공간</h1>
      <p>{{ auth.member?.nickname }} 님이 그린 길과 담아 둔 글</p>
      <TabNav class="groups" kind="button" label="내가 쓴 글과 좋아요한 글" :items="groupItems" />
    </header>

    <div class="main">
      <div class="head">
        <TabNav :label="liked ? '좋아요한 글 선택' : '내가 쓴 글 선택'" :items="tabItems" />
        <RouterLink class="btn" :to="{ name: 'my-info' }">내 정보 <ArrowIcon /></RouterLink>
      </div>

      <LoadState
        :loading="!result"
        :error="error"
        loading-text="목록을 불러오는 중…"
        :empty-text="liked ? '아직 좋아요한 글이 없습니다.' : '아직 작성한 글이 없습니다.'"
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
              :image="coverOf(course)"
              :chips="
                [
                  !liked && (course.visibility === 'PRIVATE' ? '나만 보기' : '전체 공개'),
                  SIDO[course.sidoCode],
                  tags(course.hashtags),
                ].filter((chip): chip is string => !!chip)
              "
              :lines="[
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
            class="pager"
            :page="result.page.page"
            :size="result.page.size"
            :total-count="result.page.totalCount"
          />
        </div>
      </LoadState>
    </div>
  </section>
</template>

<style scoped>
/* 홈의 히어로처럼 먹선이 상단바 바로 아래에 붙는다 */
.my-space {
  margin-block: 0 64px;
}
h1 {
  margin: 0;
}
.groups {
  margin-top: 10px;
}
.main {
  display: grid;
  gap: 20px;
}
/* 윗줄: 왼쪽에 길·장소·게시글 탭, 오른쪽 끝에 내 정보 */
.head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}
.head .btn {
  flex: none;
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
/* 넓은 화면: 제목과 탭의 글줄을 맞춘다 */
@media (min-width: 1101px) {
  .lede,
  .main {
    align-self: baseline;
  }
}
</style>
