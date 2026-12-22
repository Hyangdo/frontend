<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { listCourses, type CourseSummary } from "@/api/courses";
import { coverOf } from "@/lib/coursePhotos";
import { toApiError } from "@/api/http";
import { useResource } from "@/composables/useResource";
import {
  deletePlacePost,
  getPlacePost,
  setPlacePostLike,
  type PlacePostDetail,
} from "@/api/placePosts";
import { CATEGORY_LABELS } from "@/api/types";
import ArrowIcon from "@/components/ArrowIcon.vue";
import CommentSection from "@/components/CommentSection.vue";
import CopyLinkButton from "@/components/CopyLinkButton.vue";
import EntryCard from "@/components/EntryCard.vue";
import BaseMap from "@/components/BaseMap.vue";
import StreetView from "@/components/StreetView.vue";
import { SIDO } from "@/constants/sido";
import { kakaoRouteUrl } from "@/lib/kakaoLinks";
import { useAuthStore } from "@/stores/auth";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const busy = ref(false);
// 내 길에 담기: 내 길을 고르거나 새 길을 만들면 길 만들기에서 이 장소를 추가한다.
const cart = ref(false);
const myCourses = ref<CourseSummary[]>();
const cartError = ref("");

const {
  data: post,
  error,
  notFound,
  reload,
} = useResource(() => route.params.id, getPlacePost, {
  fallback: "글을 불러오지 못했습니다.",
  onReset: () => {
    busy.value = false;
    cart.value = false;
  },
});

// 이 장소가 담긴 길. 인기순 3개까지 보여주고, 없거나 못 불러오면 숨긴다.
const relatedCourses = ref<CourseSummary[]>([]);
watch(
  () => post.value?.postId,
  async (postId) => {
    relatedCourses.value = [];
    if (postId === undefined) return;
    try {
      const page = await listCourses({ placePostId: postId, sort: "score", size: 3 });
      if (post.value?.postId === postId) relatedCourses.value = page.items;
    } catch {
      // 덧붙이는 정보라 실패해도 글은 그대로 보여준다.
    }
  },
);

const owner = computed(
  () => auth.isLoggedIn && post.value?.author.memberId === auth.member?.memberId,
);
const canDelete = computed(() => owner.value || auth.isAdmin);
const point = computed(() => post.value && { lat: post.value.lat, lng: post.value.lng });

/** 뒤로: 앱 안에서 들어왔으면 직전 화면으로, 주소로 바로 들어왔으면 장소 추천 게시판으로. */
function back() {
  if (window.history.state?.back) router.back();
  else void router.push({ name: "board", query: { tab: "place" } });
}

async function toLogin() {
  await router.push({ name: "login", query: { redirect: route.fullPath } });
}

async function act(action: "like" | "delete") {
  const current = post.value;
  if (!current || busy.value) return;
  if (!auth.isLoggedIn) return toLogin();
  if (action === "delete" && !window.confirm("이 글을 삭제할까요? 삭제한 글은 복구할 수 없습니다."))
    return;
  busy.value = true;
  error.value = "";
  try {
    if (action === "delete") {
      await deletePlacePost(current.postId);
      await router.replace({ name: "board", query: { tab: "place" } });
    } else {
      const result = await setPlacePostLike(current.postId, !current.liked);
      current.liked = result.liked;
      current.likeCount = result.likeCount;
    }
  } catch (e) {
    error.value = toApiError(e)?.message ?? "요청을 처리하지 못했습니다. 다시 시도해 주세요.";
  } finally {
    busy.value = false;
  }
}

async function openCart() {
  if (!auth.isLoggedIn) return toLogin();
  cart.value = !cart.value;
  if (!cart.value || myCourses.value) return;
  cartError.value = "";
  try {
    myCourses.value = (await listCourses({ mine: true })).items;
  } catch (e) {
    cartError.value = toApiError(e)?.message ?? "내 길 목록을 불러오지 못했습니다.";
  }
}
</script>

<template>
  <div class="place-post">
    <!-- 길 상세와 같은 짜임. 먹선 아래 왼쪽 칸에 글의 머리와 본문, 오른쪽 두 칸에 지도와 거리 보기.
         장소 사진은 홈의 사진 더미처럼 종이 한 장으로 지도 위에 얹는다 -->
    <article class="section detail">
      <header class="lede">
        <template v-if="notFound">
          <h1>찾을 수 없는 글</h1>
          <p>지워졌거나 없는 글입니다.</p>
        </template>
        <template v-else-if="!post">
          <p v-if="!error" role="status">글을 불러오는 중…</p>
          <template v-else>
            <p role="alert">{{ error }}</p>
            <button type="button" @click="reload()">다시 시도</button>
          </template>
        </template>
        <template v-else>
          <!-- 첫 줄: 뒤로, 그리고 어디에 속한 글인지(게시판, 분류, 시·도) -->
          <div class="crumbs">
            <button type="button" class="back" @click="back">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m14 6-6 6 6 6" />
              </svg>
              <span class="sr-only">뒤로</span>
            </button>
            <RouterLink class="label" :to="{ name: 'board', query: { tab: 'place' } }"
              >장소 추천</RouterLink
            >
            <RouterLink
              class="label"
              :to="{ name: 'board', query: { tab: 'place', category: post.category } }"
              >· {{ CATEGORY_LABELS[post.category] }}</RouterLink
            >
            <span class="label">· {{ SIDO[post.sidoCode] }}</span>
          </div>
          <h1>{{ post.title }}</h1>
          <p class="label">
            {{ post.author.nickname }} · {{ post.createdAt.slice(0, 10).replaceAll("-", ".") }} ·
            조회
            {{ post.viewCount }}
          </p>
          <!-- 어느 장소인지: 얇은 선 사이에 큰 명조 이름과 길찾기 -->
          <div class="where">
            <h2>
              <span class="label">{{ post.category === "SPECIALTY" ? "판매처" : "장소" }}:</span>
              {{ post.placeName }}
            </h2>
            <a
              v-if="point"
              class="label route"
              :href="kakaoRouteUrl(post.placeName, point)"
              target="_blank"
              rel="noopener"
              >카카오맵에서 길찾기 <ArrowIcon
            /></a>
          </div>
          <!-- 버튼 줄: 왼쪽에 주 동작, 오른쪽 끝에 아이콘만 든 도구 -->
          <div class="acts">
            <div class="row">
              <button
                type="button"
                :aria-pressed="post.liked"
                :disabled="busy"
                @click="act('like')"
              >
                <svg
                  class="icon"
                  :class="{ full: post.liked }"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    d="M12 20s-7-4.4-7-9.6A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.4C19 15.6 12 20 12 20z"
                  />
                </svg>
                좋아요 {{ post.likeCount }}
              </button>
              <div class="cart">
                <button type="button" :aria-expanded="cart" @click="openCart">
                  내 길에 담기
                  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </button>
                <!-- 먹선 상자. 상단바 닉네임 메뉴와 같은 말투 -->
                <div v-if="cart" class="cart-panel">
                  <p v-if="cartError" role="alert">{{ cartError }}</p>
                  <p v-else-if="!myCourses" role="status">불러오는 중…</p>
                  <RouterLink
                    v-for="course in myCourses"
                    :key="course.courseId"
                    :to="{
                      name: 'course-maker',
                      query: { courseId: course.courseId, placePostId: post.postId },
                    }"
                    >{{ course.title }}</RouterLink
                  >
                  <RouterLink
                    class="new"
                    :to="{ name: 'course-maker', query: { placePostId: post.postId } }"
                    >+ 새 길 만들기</RouterLink
                  >
                </div>
              </div>
            </div>
            <div class="tools">
              <CopyLinkButton icon />
              <RouterLink
                v-if="owner"
                class="btn tool"
                title="수정"
                :to="{ name: 'place-post-edit', params: { id: post.postId } }"
              >
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
                </svg>
                <span class="sr-only">수정</span>
              </RouterLink>
              <button
                v-if="canDelete"
                type="button"
                class="tool del"
                title="삭제"
                :disabled="busy"
                @click="act('delete')"
              >
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10 11v5M14 11v5" />
                </svg>
                <span class="sr-only">삭제</span>
              </button>
            </div>
          </div>
          <p v-if="error" role="alert">{{ error }}</p>
        </template>
      </header>

      <template v-if="post">
        <!-- 지도와 거리 보기. 사진은 종이 한 장으로 지도 오른쪽에 얹는다 -->
        <div class="stage">
          <div class="map">
            <BaseMap v-if="point" :center="point" :points="[]" :selection="point" />
            <figure v-if="post.imageUrl" class="snap">
              <img
                :src="post.imageUrl"
                :alt="post.placeName"
                @error="($event.target as HTMLImageElement).parentElement!.hidden = true"
              />
              <figcaption>{{ post.placeName }}</figcaption>
            </figure>
          </div>
          <StreetView v-if="point" class="street" :point="point">
            <p class="label">거리 보기 · {{ post.placeName }}</p>
          </StreetView>
        </div>

        <!-- 본문과 이 장소가 담긴 길 -->
        <div class="text">
          <p class="content">{{ post.content }}</p>
          <section v-if="relatedCourses.length" class="related" aria-label="이 장소가 담긴 길">
            <h2>이 장소가 담긴 길</h2>
            <EntryCard
              v-for="course in relatedCourses"
              :key="course.courseId"
              :to="{ name: 'course-detail', params: { id: course.courseId } }"
              :title="course.title"
              :image="coverOf(course)"
              :chips="[SIDO[course.sidoCode]]"
              :lines="[
                `장소 ${course.items.length}곳 · 좋아요 ${course.likeCount} · ${course.author.nickname}`,
              ]"
            />
          </section>
        </div>
      </template>
    </article>

    <CommentSection v-if="post" target="place-posts" :id="post.postId" />
  </div>
</template>

<style scoped>
.place-post {
  padding-bottom: 64px;
}
.detail {
  overflow-wrap: anywhere;
  word-break: keep-all;
}
h1,
p {
  margin: 0;
}
/* 머리의 요소 사이를 넉넉히 띄운다: 첫 줄, 제목, 글쓴이 줄, 장소 이름, 버튼 줄 */
.lede {
  gap: 14px;
}
.lede p.label {
  color: var(--color-text-secondary);
  white-space: normal;
}
/* 어느 장소인지: 위아래 얇은 선 사이에 큰 명조 이름. 길 상세의 큰 숫자와 같은 자리 */
.where {
  display: grid;
  justify-items: start;
  gap: 8px;
  width: 100%;
  margin: 14px 0 10px;
  padding: 24px 0;
  border-block: 1px solid var(--color-border);
}
.where h2 {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 10px;
  margin: 0;
  font-size: clamp(var(--text-xl), 2.2vw, var(--text-2xl));
}
.route {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--color-text-muted);
}
.route:hover {
  color: var(--color-text);
}
.route svg {
  width: 13px;
  height: 13px;
}
/* 내 길에 담기: 누르면 아래에 먹선 상자가 열린다 */
.cart {
  position: relative;
}
.cart-panel {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 2;
  display: grid;
  min-width: 240px;
  border: 1px solid var(--color-rule);
  background: var(--color-bg);
}
.cart-panel > * {
  padding: 10px 14px;
  color: var(--color-text);
  font-size: var(--text-sm);
  text-decoration: none;
}
.cart-panel > * + * {
  border-top: 1px solid var(--color-rule);
}
.cart-panel a:hover {
  background: var(--color-text);
  color: var(--color-bg);
}
.new {
  font-weight: 700;
}

/* 지도와 거리 보기 */
.stage {
  display: grid;
  gap: 16px;
  --map-height: clamp(300px, 52vh, 680px);
  --street-height: clamp(160px, 24vh, 300px);
}
.map {
  position: relative;
}
/* 홈 히어로의 지도처럼 인쇄물같이 빛이 바랜 색에 종이 결을 깐다 */
.map :deep(canvas) {
  filter: sepia(0.16) saturate(0.88) contrast(0.96);
}
.map::after {
  position: absolute;
  inset: 0;
  background: var(--grain);
  content: "";
  pointer-events: none;
}
/* 사진: 홈 사진 더미와 같은 종이 한 장. 지도 오른쪽에 살짝 기울여 얹는다 */
.snap {
  --size: clamp(200px, 21vw, 420px);
  --edge: calc(var(--size) * 0.035);
  position: absolute;
  top: 50%;
  right: 5%;
  z-index: 1;
  width: var(--size);
  margin: 0;
  padding: var(--edge) var(--edge) 0;
  background: var(--grain), var(--color-surface);
  box-shadow:
    0 1px 2px rgb(28 28 30 / 22%),
    0 16px 30px rgb(28 28 30 / 26%);
  transform: translateY(-50%) rotate(3deg);
  animation: drop 0.6s cubic-bezier(0.34, 1.4, 0.64, 1) backwards;
}
@keyframes drop {
  from {
    opacity: 0;
    transform: translateY(calc(-50% - 46px)) rotate(10deg);
  }
}
.snap[hidden] {
  display: none;
}
.snap img {
  display: block;
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  filter: var(--filter-photo);
}
.snap figcaption {
  padding-block: calc(var(--size) * 0.05);
  overflow: hidden;
  font-size: calc(var(--size) * 0.052);
  font-weight: 500;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.street p {
  margin-bottom: 8px;
}

/* 본문 */
.text {
  display: grid;
  gap: 64px;
}
.content {
  max-width: 40em;
  font-size: clamp(var(--text-md), 1.15vw, var(--text-lg));
  line-height: 1.8;
  white-space: pre-wrap;
}
.related {
  display: grid;
}
.related h2 {
  margin: 0 0 18px;
  font-size: var(--text-xl);
}

/* 넓은 화면: 왼쪽 칸에 머리와 본문, 오른쪽 두 칸에 지도. 지도는 글을 내리는 동안 상단바 아래에 붙는다 */
@media (min-width: 1101px) {
  /* 윗줄은 머리 높이만큼만, 남는 높이는 본문 줄이 갖는다 */
  .detail {
    grid-template-rows: auto 1fr;
  }
  .detail > .text {
    grid-row: 2;
    grid-column: 1;
    margin-top: 28px;
  }
  .detail > .stage {
    position: sticky;
    top: calc(var(--header-height) + 12px);
    grid-row: 1 / span 2;
    grid-column: 2 / 4;
    /* 지도와 거리 보기가 한 화면에 들어오게 나눈다 */
    --map-height: calc((100vh - var(--header-height) - 80px) * 0.66);
    --street-height: calc((100vh - var(--header-height) - 80px) * 0.34);
  }
}
/* 좁은 화면: 사진은 지도 아래에 가운데로 */
@media (max-width: 800px) {
  .snap {
    --size: min(72vw, 320px);
    position: relative;
    top: auto;
    right: auto;
    margin: -48px auto 0;
    transform: rotate(2deg);
    animation: none;
  }
}
</style>
