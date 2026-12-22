<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { useRoute, useRouter, RouterLink } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { SIDO } from "@/constants/sido";
import CommentSection from "@/components/CommentSection.vue";
import CopyLinkButton from "@/components/CopyLinkButton.vue";
import BaseMap from "@/components/BaseMap.vue";
import StreetView from "@/components/StreetView.vue";
import type { Point } from "@/lib/kakaoMaps";
import { formatDistance, routeKm } from "@/lib/distance";
import { kakaoRouteUrl } from "@/lib/kakaoLinks";
import { getCourse, deleteCourse, setCourseLike } from "@/api/courses";
import { useResource } from "@/composables/useResource";
import { useRoutePlayer } from "@/composables/useRoutePlayer";
import { toApiError } from "@/api/http";

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();
const busy = ref(false);
const center = ref<Point>();
function focus(point: Point) {
  center.value = { lat: point.lat, lng: point.lng };
}
// 로그인한 회원이 바뀌면 좋아요 여부가 달라지므로 다시 불러온다.
const {
  data: course,
  error,
  notFound,
  reload,
} = useResource(() => route.params.id, getCourse, {
  fallback: "길을 불러오지 못했습니다.",
  deps: [() => auth.member?.memberId],
  onReset: () => {
    busy.value = false;
    center.value = undefined;
  },
  onLoaded: (result) => {
    if (result.items[0]) focus(result.items[0]);
  },
});
const owner = computed(
  () => auth.isLoggedIn && course.value?.author.memberId === auth.member?.memberId,
);
const canDelete = computed(
  () => owner.value || (auth.isAdmin && course.value?.visibility === "PUBLIC"),
);
const days = computed(() =>
  [...new Set(course.value?.items.map((item) => item.dayNo))].map((day) => {
    const places = course.value!.items.filter((item) => item.dayNo === day);
    return { day, places, km: routeKm(places) };
  }),
);
// 길 따라가기: 지도가 일차와 방문 순서대로 장소를 따라간다.
const player = useRoutePlayer(() => days.value.flatMap((d) => d.places));
watch(player.current, async (place) => {
  if (!place) return;
  await nextTick();
  // 시간표에서 지금 장소가 보이게 한다.
  document
    .querySelector(".stop.active")
    ?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
});
// 다른 길로 넘어가면 멈춘다.
watch(
  () => course.value?.courseId,
  () => player.stop(),
);
/** 장소를 직접 누르면 따라가기를 멈추고 그 장소를 본다. */
function show(point: Point) {
  player.stop();
  focus(point);
}
/** 지금 보고 있는 장소. 따라가는 중이면 그 장소, 아니면 마지막에 누른 장소다. 거리 보기가 이곳을 보여준다. */
const viewing = computed(
  () =>
    player.current.value ??
    course.value?.items.find(
      (item) => item.lat === center.value?.lat && item.lng === center.value?.lng,
    ),
);
// 일차 안에서만 더한다. 전날 마지막 장소에서 다음 날 첫 장소까지는 넣지 않는다.
const totalKm = computed(() => days.value.reduce((sum, d) => sum + d.km, 0));

async function act(action: "like" | "delete") {
  const current = course.value;
  if (!current || busy.value) return;
  if (!auth.isLoggedIn) {
    await router.push({ name: "login", query: { redirect: route.fullPath } });
    return;
  }
  if (
    action === "delete" &&
    (!canDelete.value || !window.confirm("이 길을 삭제할까요? 삭제한 길은 복구할 수 없습니다."))
  )
    return;
  busy.value = true;
  error.value = "";
  try {
    if (action === "delete") {
      await deleteCourse(current.courseId);
      if (current === course.value)
        await router.replace({ name: "board", query: { tab: "course" } });
    } else {
      const result = await setCourseLike(current.courseId, !current.liked);
      current.liked = result.liked;
      current.likeCount = result.likeCount;
    }
  } catch (e) {
    if (current === course.value)
      error.value = toApiError(e)?.message ?? "요청을 처리하지 못했습니다. 다시 시도해 주세요.";
  } finally {
    if (current === course.value) busy.value = false;
  }
}
</script>

<template>
  <article class="wrap detail">
    <RouterLink to="/board?tab=course">← 길 목록</RouterLink>
    <div v-if="notFound">
      <h1>찾을 수 없는 길</h1>
      <p class="muted">지워졌거나 볼 수 없는 길입니다.</p>
    </div>
    <div v-else-if="!course">
      <p v-if="!error" role="status">길을 불러오는 중…</p>
      <template v-else
        ><p role="alert">{{ error }}</p>
        <button @click="reload()">다시 시도</button></template
      >
    </div>
    <template v-else>
      <header>
        <div class="row">
          <span class="chip">{{ SIDO[course.sidoCode] }}</span>
          <span v-if="course.visibility === 'PRIVATE'" class="chip">나만 보기</span>
          <RouterLink
            v-for="tag in course.hashtags"
            :key="tag"
            class="muted tag"
            :to="{ name: 'board', query: { tab: 'course', keyword: tag } }"
            >#{{ tag }}</RouterLink
          >
        </div>
        <h1>{{ course.title }}</h1>
        <div class="row">
          <span class="muted"
            >{{ course.author.nickname }} · {{ course.createdAt.slice(0, 10) }} · 조회
            {{ course.viewCount }}
            <template v-if="totalKm > 0">
              · 이동 약 {{ formatDistance(totalKm) }}(직선 거리)</template
            ></span
          >
          <div class="row actions">
            <button :aria-pressed="course.liked" :disabled="busy" @click="act('like')">
              {{ course.liked ? "♥" : "♡" }} 좋아요 {{ course.likeCount }}
            </button>
            <!-- 나만 보기 길은 주소를 받아도 열 수 없다. -->
            <CopyLinkButton v-if="course.visibility === 'PUBLIC'" />
            <RouterLink
              class="btn main"
              :to="{ name: 'course-maker', query: { copyFrom: course.courseId } }"
              >이 길 따라 하기</RouterLink
            >
            <RouterLink
              v-if="owner"
              class="btn"
              :to="{ name: 'course-maker', query: { courseId: course.courseId } }"
              >수정</RouterLink
            >
            <button v-if="canDelete" class="danger" :disabled="busy" @click="act('delete')">
              삭제
            </button>
          </div>
        </div>
        <p v-if="error" role="alert">{{ error }}</p>
      </header>
      <div class="layout">
        <div class="map">
          <BaseMap
            fit-route
            v-if="center"
            :center="center"
            :points="course.items"
            :spotlight="player.current.value"
          />
          <button
            v-if="course.items.length > 1"
            type="button"
            class="play"
            :aria-pressed="player.playing.value"
            @click="player.toggle()"
          >
            {{ player.playing.value ? "■ 멈춤" : "▶ 길 따라가기" }}
          </button>
          <StreetView v-if="viewing" class="street" :point="viewing">
            <p class="muted">거리 보기 · {{ viewing.placeName }}</p>
          </StreetView>
        </div>
        <div>
          <section v-for="{ day, places, km } in days" :key="day">
            <h2>
              {{ day }}일차
              <span class="muted"
                >{{ places.length }}곳<template v-if="km > 0">
                  · {{ formatDistance(km) }}</template
                ></span
              >
            </h2>
            <div
              v-for="(p, i) in places"
              :key="p.visitOrder"
              class="card stop"
              :class="{ active: player.current.value === p }"
              @click="show(p)"
            >
              <button
                type="button"
                class="chip number"
                :aria-label="p.placeName + ' 지도에서 보기'"
              >
                {{ i + 1 }}
              </button>
              <span v-if="p.visitTime" class="time">{{ p.visitTime.slice(0, 5) }}</span>
              <span class="body"
                ><strong>{{ p.placeName }}</strong>
                <span v-if="p.stayMinutes" class="muted">{{ p.stayMinutes }}분 머묾</span>
                <span v-if="p.memo" class="memo">{{ p.memo }}</span></span
              >
              <img
                v-if="p.imageUrl"
                :src="p.imageUrl"
                alt=""
                loading="lazy"
                @error="($event.target as HTMLImageElement).hidden = true"
              />
              <a
                class="route"
                :href="kakaoRouteUrl(p.placeName, p)"
                target="_blank"
                rel="noopener"
                @click.stop
                >길찾기</a
              >
            </div>
          </section>
          <p v-if="course.items.some((item) => item.imageUrl)" class="muted credit">
            사진: 한국관광공사
          </p>
        </div>
      </div>
      <CommentSection target="courses" :id="course.courseId" />
    </template>
  </article>
</template>

<style scoped>
.detail {
  padding-block: 32px 64px;
  overflow-wrap: anywhere;
}
header {
  margin-block: 24px;
}
h1 {
  margin-block: 12px;
}
.actions {
  margin-left: auto;
}
.layout {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 28px;
  align-items: start;
}
.map {
  position: sticky;
  top: calc(var(--header-height) + 18px);
  /* 지도, 길 따라가기, 거리 보기가 한 화면에 들어오게 나눈다. */
  --map-height: clamp(300px, 42vh, 520px);
  --street-height: clamp(180px, 26vh, 300px);
}
.street p {
  margin: 12px 0 6px;
}
section {
  margin-bottom: 24px;
}
.tag {
  text-decoration: none;
}
.tag:hover {
  text-decoration: underline;
}
.stop {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  margin-bottom: 10px;
  cursor: pointer;
}
.stop.active {
  border-color: var(--color-selected-border);
  box-shadow: 0 0 0 2px var(--color-selected-border);
  background: var(--color-selected-bg);
}
.play {
  width: 100%;
  margin-top: 10px;
  font-weight: 700;
}
.number {
  flex: none;
  min-height: 0;
  border: 0;
}
.time {
  flex: none;
  font-family: var(--font-title);
  font-size: var(--text-lg);
  color: var(--color-text-brand);
}
.body {
  flex: 1;
}
.stop img {
  flex: none;
  width: 88px;
  height: 64px;
  border-radius: var(--radius-sm);
  object-fit: cover;
}
.route {
  flex: none;
  font-size: var(--text-sm);
}
.credit {
  margin: 0;
  font-size: var(--text-xs);
  text-align: right;
}
.stop:hover {
  border-color: var(--color-selected-border);
}
.stop strong,
.stop .muted,
.memo {
  display: block;
}
.memo {
  margin-top: 5px;
  white-space: pre-wrap;
}
@media (max-width: 800px) {
  .layout {
    grid-template-columns: 1fr;
  }
  .map {
    position: static;
    --map-height: 300px;
  }
  .actions {
    margin-left: 0;
  }
}
</style>
