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
  <article class="wrap detail">
    <RouterLink :to="{ name: 'board', query: { tab: 'place' } }">← 장소 추천 목록</RouterLink>

    <div v-if="notFound" class="state">
      <h1>찾을 수 없는 글</h1>
      <p class="muted">지워졌거나 없는 글입니다.</p>
    </div>
    <div v-else-if="!post" class="state">
      <p v-if="!error" role="status">글을 불러오는 중…</p>
      <template v-else>
        <p role="alert">{{ error }}</p>
        <button type="button" @click="reload()">다시 시도</button>
      </template>
    </div>

    <template v-else>
      <header>
        <div class="row">
          <span class="chip">{{ CATEGORY_LABELS[post.category] }}</span>
          <span class="chip">{{ SIDO[post.sidoCode] }}</span>
          <div class="cart row">
            <CopyLinkButton />
            <button type="button" class="main" :aria-expanded="cart" @click="openCart">
              내 길에 담기
            </button>
            <div v-if="cart" class="card cart-panel">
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
        <h1>{{ post.title }}</h1>
        <div class="row">
          <span class="muted"
            >{{ post.author.nickname }} · {{ post.createdAt.slice(0, 10) }} · 조회
            {{ post.viewCount }}</span
          >
          <div class="row actions">
            <button type="button" :aria-pressed="post.liked" :disabled="busy" @click="act('like')">
              {{ post.liked ? "♥" : "♡" }} 좋아요 {{ post.likeCount }}
            </button>
            <RouterLink
              v-if="owner"
              class="btn"
              :to="{ name: 'place-post-edit', params: { id: post.postId } }"
              >수정</RouterLink
            >
            <button
              v-if="canDelete"
              type="button"
              class="danger"
              :disabled="busy"
              @click="act('delete')"
            >
              삭제
            </button>
          </div>
        </div>
        <p v-if="error" role="alert">{{ error }}</p>
      </header>

      <figure v-if="post.imageUrl" class="photo">
        <img
          :src="post.imageUrl"
          :alt="post.placeName"
          @error="($event.target as HTMLImageElement).parentElement!.hidden = true"
        />
        <figcaption class="muted">사진: 한국관광공사</figcaption>
      </figure>

      <p class="content">{{ post.content }}</p>

      <section>
        <div class="row place-head">
          <h2>{{ post.category === "SPECIALTY" ? "판매처" : "장소" }}: {{ post.placeName }}</h2>
          <a
            v-if="point"
            class="btn"
            :href="kakaoRouteUrl(post.placeName, point)"
            target="_blank"
            rel="noopener"
            >카카오맵에서 길찾기</a
          >
        </div>
        <BaseMap v-if="point" :center="point" :points="[]" :selection="point" />
      </section>

      <StreetView v-if="point" class="street" :point="point" />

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

      <CommentSection target="place-posts" :id="post.postId" />
    </template>
  </article>
</template>

<style scoped>
/* 후기 구역은 이 화면의 글 폭에 맞춘다 */
.comments {
  margin-inline: 0;
}
.detail {
  max-width: 880px;
  padding-block: 32px 64px;
  overflow-wrap: anywhere;
}
.state {
  padding-block: 32px;
}
header {
  margin-block: 24px;
}
h1 {
  margin-block: 12px;
}
.actions,
.cart {
  margin-left: auto;
}
.cart {
  position: relative;
}
.cart-panel {
  position: absolute;
  right: 0;
  z-index: 1;
  display: grid;
  gap: 6px;
  min-width: 220px;
  margin-top: 6px;
}
.cart-panel p {
  margin: 0;
}
.new {
  font-weight: 700;
}
.street {
  margin-top: 32px;
}
.related {
  display: grid;
  gap: 10px;
  margin-top: 32px;
}
.related h2 {
  margin: 0;
}
.place-head {
  justify-content: space-between;
  margin-bottom: 12px;
}
.place-head h2 {
  margin: 0;
}
.photo {
  margin: 0 0 24px;
}
.photo img {
  display: block;
  width: 100%;
  max-height: 440px;
  object-fit: cover;
}
.photo figcaption {
  margin-top: 6px;
  font-size: var(--text-xs);
  text-align: right;
}
.content {
  margin-block: 0 32px;
  white-space: pre-wrap;
}
@media (max-width: 800px) {
  .actions {
    margin-left: 0;
  }
}
</style>
