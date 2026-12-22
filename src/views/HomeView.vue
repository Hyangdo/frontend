<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { listCourses, type CourseSummary } from "@/api/courses";
import { listFreePosts, type FreePostSummary } from "@/api/freePosts";
import { listPlacePosts, type PlacePostSummary } from "@/api/placePosts";
import { CATEGORY_LABELS } from "@/api/types";
import KakaoMap from "@/components/KakaoMap.vue";
import SidoTabs from "@/components/SidoTabs.vue";
import { SIDO, type SidoCode } from "@/constants/sido";

const route = useRoute();

// 추천 여행 루트: 전체 인기 길 1~3위
const courses = ref<CourseSummary[]>();
const coursesFailed = ref(false);
const selected = ref(0);
const course = computed(() => courses.value?.[selected.value]);
const days = computed(() => {
  const items = course.value?.items ?? [];
  return [...new Set(items.map((p) => p.dayNo))]
    .sort((a, b) => a - b)
    .map((day) => ({
      day,
      names: items
        .filter((p) => p.dayNo === day)
        .sort((a, b) => a.visitOrder - b.visitOrder)
        .map((p) => p.placeName),
    }));
});

async function loadCourses() {
  coursesFailed.value = false;
  try {
    courses.value = (await listCourses({ sort: "score", size: 3 })).items;
  } catch {
    coursesFailed.value = true;
  }
}
void loadCourses();

// 지역별 인기 장소: 시·도 탭(?sido=)의 장소 추천 글 1~3위
const sido = computed(() => {
  const value = route.query.sido;
  return typeof value === "string" && value in SIDO ? (value as SidoCode) : undefined;
});
const places = ref<PlacePostSummary[]>();
const placesFailed = ref(false);
watch(
  sido,
  async (code, _, cleanup) => {
    const controller = new AbortController();
    cleanup(() => controller.abort());
    places.value = undefined;
    placesFailed.value = false;
    try {
      const page = await listPlacePosts(
        { sort: "score", size: 3, sidoCode: code },
        controller.signal,
      );
      if (!controller.signal.aborted) places.value = page.items;
    } catch {
      if (!controller.signal.aborted) placesFailed.value = true;
    }
  },
  { immediate: true },
);

// 길 위의 이야기: 자유게시판 최신 글 3개
const stories = ref<FreePostSummary[]>();
const storiesFailed = ref(false);
async function loadStories() {
  storiesFailed.value = false;
  try {
    stories.value = (await listFreePosts({ size: 3 })).items;
  } catch {
    storiesFailed.value = true;
  }
}
void loadStories();
</script>

<template>
  <div class="home">
    <section class="wrap block">
      <h2>추천 여행 루트</h2>
      <div v-if="coursesFailed" class="card">
        <p role="alert">인기 길을 불러오지 못했습니다.</p>
        <button type="button" @click="loadCourses">다시 시도</button>
      </div>
      <p v-else-if="!courses" role="status">인기 길을 불러오는 중…</p>
      <div v-else-if="courses.length === 0" class="card empty">
        <p>첫 길을 만들어 보세요.</p>
        <RouterLink class="btn pri" :to="{ name: 'course-maker' }">길 만들기</RouterLink>
      </div>
      <template v-else-if="course">
        <div class="route">
          <KakaoMap
            v-if="course.items[0]"
            :key="course.courseId"
            fit-route
            :center="course.items[0]"
            :points="course.items"
          />
          <div class="card route-detail">
            <span class="chip">{{ SIDO[course.sidoCode] }}</span>
            <h3>{{ course.title }}</h3>
            <p v-for="d in days" :key="d.day">
              <strong>{{ d.day }}일차</strong> {{ d.names.join(" → ") }}
            </p>
          </div>
        </div>
        <div class="row route-actions">
          <RouterLink class="btn" :to="{ name: 'course-detail', params: { id: course.courseId } }"
            >추천 게시글 바로가기</RouterLink
          >
          <RouterLink class="btn pri" :to="{ name: 'course-maker' }">나만의 루트 만들기</RouterLink>
          <div v-if="courses.length > 1" class="row pager" aria-label="추천 길 선택">
            <button
              v-for="(c, index) in courses"
              :key="c.courseId"
              type="button"
              :aria-pressed="index === selected"
              @click="selected = index"
            >
              {{ index + 1 }}
            </button>
          </div>
        </div>
      </template>
    </section>

    <section class="wrap block">
      <div class="row head">
        <h2>지역별 인기 장소</h2>
        <RouterLink :to="{ name: 'board', query: { tab: 'place', sido } }">더 보기</RouterLink>
      </div>
      <SidoTabs />
      <p v-if="placesFailed" role="alert">인기 장소를 불러오지 못했습니다.</p>
      <p v-else-if="!places" role="status">인기 장소를 불러오는 중…</p>
      <p v-else-if="places.length === 0" class="muted">아직 추천 글이 없습니다.</p>
      <ol v-else class="places">
        <li v-for="(post, index) in places" :key="post.postId">
          <RouterLink
            class="card place"
            :to="{ name: 'place-post-detail', params: { id: post.postId } }"
          >
            <span class="rank">{{ String(index + 1).padStart(2, "0") }}</span>
            <strong>{{ post.title }}</strong>
            <span class="row">
              <span class="chip">{{ CATEGORY_LABELS[post.category] }}</span>
              <span class="chip">{{ SIDO[post.sidoCode] }}</span>
            </span>
          </RouterLink>
        </li>
      </ol>
    </section>

    <section class="wrap block">
      <div class="row head">
        <h2>길 위의 이야기</h2>
        <RouterLink :to="{ name: 'board', query: { tab: 'free' } }">더 보기</RouterLink>
      </div>
      <div v-if="storiesFailed">
        <p role="alert">자유게시판 글을 불러오지 못했습니다.</p>
        <button type="button" @click="loadStories">다시 시도</button>
      </div>
      <p v-else-if="!stories" role="status">자유게시판 글을 불러오는 중…</p>
      <p v-else-if="stories.length === 0" class="muted">아직 글이 없습니다.</p>
      <ul v-else class="card stories">
        <li v-for="post in stories" :key="post.freePostId">
          <RouterLink :to="{ name: 'free-post-detail', params: { id: post.freePostId } }">{{
            post.title
          }}</RouterLink>
          <span class="muted">{{ SIDO[post.sidoCode] }} · {{ post.author.nickname }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.home {
  padding-block: 32px 64px;
}
.block {
  display: grid;
  gap: 14px;
  margin-bottom: 40px;
}
h2 {
  margin: 0;
}
.head {
  justify-content: space-between;
}
.route {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 18px;
  align-items: start;
}
.route-detail p {
  margin: 8px 0 0;
  overflow-wrap: anywhere;
}
.route-actions .pager {
  margin-left: auto;
  gap: 6px;
}
.pager button {
  min-width: 44px;
  padding: 0;
}
[aria-pressed="true"] {
  background: var(--indbg);
  border-color: var(--indbg);
  color: white;
}
.empty {
  display: grid;
  justify-items: start;
  gap: 10px;
}
.empty p {
  margin: 0;
}
.places {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.place {
  display: grid;
  gap: 8px;
  height: 100%;
  color: var(--ink);
  text-decoration: none;
  overflow-wrap: anywhere;
}
.place:hover {
  border-color: var(--ind);
}
.rank {
  font-family: var(--font-title);
  font-size: 24px;
  color: var(--acc);
}
.stories {
  margin: 0;
  padding-block: 4px;
  list-style: none;
}
.stories li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}
.stories li:last-child {
  border-bottom: 0;
}
.stories a {
  color: inherit;
  font-weight: 500;
  text-decoration: none;
  overflow-wrap: anywhere;
}
[role="alert"] {
  color: var(--acc);
}
@media (max-width: 800px) {
  .route,
  .places {
    grid-template-columns: 1fr;
  }
  .route-actions .pager {
    margin-left: 0;
  }
}
</style>
