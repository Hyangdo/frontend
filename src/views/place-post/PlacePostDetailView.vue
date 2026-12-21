<script setup lang="ts">
import axios from "axios";
import { computed, ref, watch } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { listCourses, type CourseSummary } from "@/api/courses";
import { toApiError } from "@/api/http";
import {
  deletePlacePost,
  getPlacePost,
  setPlacePostLike,
  type PlacePostDetail,
} from "@/api/placePosts";
import { CATEGORY_LABELS } from "@/api/types";
import KakaoMap from "@/components/KakaoMap.vue";
import { SIDO } from "@/constants/sido";
import { useAuthStore } from "@/stores/auth";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const post = ref<PlacePostDetail>();
const error = ref("");
const notFound = ref(false);
const busy = ref(false);
const retry = ref(0);
// 내 길에 담기: 내 길을 고르거나 새 길을 만들면 길 만들기에서 이 장소를 추가한다.
const cart = ref(false);
const myCourses = ref<CourseSummary[]>();
const cartError = ref("");

const owner = computed(
  () => auth.isLoggedIn && post.value?.author.memberId === auth.member?.memberId,
);
const canDelete = computed(() => owner.value || auth.isAdmin);
const point = computed(() => post.value && { lat: post.value.lat, lng: post.value.lng });

watch(
  [() => route.params.id, retry],
  async ([param], _, cleanup) => {
    post.value = undefined;
    error.value = "";
    notFound.value = false;
    busy.value = false;
    cart.value = false;
    if (typeof param !== "string" || !/^[1-9]\d*$/.test(param)) {
      notFound.value = true;
      return;
    }
    const controller = new AbortController();
    cleanup(() => controller.abort());
    try {
      const result = await getPlacePost(Number(param), controller.signal);
      if (!controller.signal.aborted) post.value = result;
    } catch (e) {
      if (controller.signal.aborted) return;
      if (axios.isAxiosError(e) && e.response?.status === 404) notFound.value = true;
      else error.value = toApiError(e)?.message ?? "글을 불러오지 못했습니다.";
    }
  },
  { immediate: true },
);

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
        <button type="button" @click="retry++">다시 시도</button>
      </template>
    </div>

    <template v-else>
      <header>
        <div class="row">
          <span class="chip">{{ CATEGORY_LABELS[post.category] }}</span>
          <span class="chip">{{ SIDO[post.sidoCode] }}</span>
          <div class="cart">
            <button type="button" :aria-expanded="cart" @click="openCart">내 길에 담기</button>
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
            <button v-if="canDelete" type="button" :disabled="busy" @click="act('delete')">
              삭제
            </button>
          </div>
        </div>
        <p v-if="error" role="alert">{{ error }}</p>
      </header>

      <p class="content">{{ post.content }}</p>

      <section>
        <h2>{{ post.category === "SPECIALTY" ? "판매처" : "장소" }}: {{ post.placeName }}</h2>
        <KakaoMap v-if="point" :center="point" :points="[]" :selection="point" />
      </section>
    </template>
  </article>
</template>

<style scoped>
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
[aria-pressed="true"] {
  background: var(--indbg);
  color: white;
}
.content {
  margin-block: 0 32px;
  white-space: pre-wrap;
}
[role="alert"] {
  color: var(--acc);
}
@media (max-width: 800px) {
  .actions {
    margin-left: 0;
  }
}
</style>
