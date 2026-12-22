<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { useRoute, useRouter, RouterLink } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { SIDO } from "@/constants/sido";
import CommentSection from "@/components/CommentSection.vue";
import CopyLinkButton from "@/components/CopyLinkButton.vue";
import ArrowIcon from "@/components/ArrowIcon.vue";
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
    // 방문 시간이 하나라도 있는 일차는 시간 칸을 두어 시간표로 보여준다.
    return { day, places, km: routeKm(places), timed: places.some((p) => p.visitTime) };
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
/** 머리의 큰 숫자: 며칠, 몇 곳, 얼마나 움직이는지. 거리는 숫자와 단위를 나눠 적는다. */
const stats = computed(() => {
  const [, amount = "", unit = ""] = formatDistance(totalKm.value).match(/^([\d.]+)(.*)$/) ?? [];
  return [
    { value: days.value.length, unit: "일 일정" },
    { value: course.value?.items.length ?? 0, unit: "곳" },
    ...(totalKm.value > 0 ? [{ value: amount, unit: `${unit} · 직선` }] : []),
  ];
});
/** 뒤로: 앱 안에서 들어왔으면 직전 화면으로, 주소로 바로 들어왔으면 길 추천 게시판으로. */
function back() {
  if (window.history.state?.back) router.back();
  else void router.push({ name: "board", query: { tab: "course" } });
}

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
  <div class="course">
    <!-- 홈의 구역과 같은 짜임. 먹선 아래 왼쪽에 길의 머리와 일정(노선도), 오른쪽에 따라 붙는 지도와 거리 보기 -->
    <article class="section detail">
      <header class="lede">
        <template v-if="notFound">
          <h1>찾을 수 없는 길</h1>
          <p>지워졌거나 볼 수 없는 길입니다.</p>
        </template>
        <template v-else-if="!course">
          <p v-if="!error" role="status">길을 불러오는 중…</p>
          <template v-else>
            <p role="alert">{{ error }}</p>
            <button @click="reload()">다시 시도</button>
          </template>
        </template>
        <template v-else>
          <!-- 첫 줄: 뒤로, 그리고 어디에 속한 글인지(게시판, 시·도, 공개 범위, 해시태그) -->
          <div class="crumbs">
            <button type="button" class="back" @click="back">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m14 6-6 6 6 6" />
              </svg>
              <span class="sr-only">뒤로</span>
            </button>
            <RouterLink class="label" to="/board?tab=course">길 추천</RouterLink>
            <span class="label">· {{ SIDO[course.sidoCode] }}</span>
            <span v-if="course.visibility === 'PRIVATE'" class="label">· 나만 보기</span>
            <RouterLink
              v-for="tag in course.hashtags"
              :key="tag"
              class="label tag"
              :to="{ name: 'board', query: { tab: 'course', keyword: tag } }"
              >#{{ tag }}</RouterLink
            >
          </div>
          <h1>{{ course.title }}</h1>
          <p class="label">
            {{ course.author.nickname }} ·
            {{ course.createdAt.slice(0, 10).replaceAll("-", ".") }} · 조회 {{ course.viewCount }}
          </p>
          <!-- 이 길의 크기를 큰 숫자로: 며칠, 몇 곳, 얼마나 움직이는지 -->
          <ul class="stats">
            <li v-for="stat in stats" :key="stat.unit">
              <b>{{ stat.value }}</b><span class="label">{{ stat.unit }}</span>
            </li>
          </ul>
          <!-- 버튼 줄: 왼쪽에 주 동작, 오른쪽 끝에 아이콘만 든 도구 -->
          <div class="bar">
            <div class="row main">
              <button :aria-pressed="course.liked" :disabled="busy" @click="act('like')">
                <svg
                  class="icon"
                  :class="{ full: course.liked }"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    d="M12 20s-7-4.4-7-9.6A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.4C19 15.6 12 20 12 20z"
                  />
                </svg>
                좋아요 {{ course.likeCount }}
              </button>
              <RouterLink
                class="btn"
                :to="{ name: 'course-maker', query: { copyFrom: course.courseId } }"
                >이 길 따라 하기 <ArrowIcon
              /></RouterLink>
            </div>
            <div class="tools">
              <!-- 나만 보기 길은 주소를 받아도 열 수 없다. -->
              <CopyLinkButton v-if="course.visibility === 'PUBLIC'" icon />
              <RouterLink
                v-if="owner"
                class="btn tool"
                title="수정"
                :to="{ name: 'course-maker', query: { courseId: course.courseId } }"
              >
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
                </svg>
                <span class="sr-only">수정</span>
              </RouterLink>
              <button
                v-if="canDelete"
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

      <template v-if="course">
        <!-- 지도와 거리 보기. 넓은 화면에서는 일정을 내리는 동안 따라 붙는다 -->
        <div class="stage">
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
              <svg class="icon full" viewBox="0 0 24 24" aria-hidden="true">
                <path :d="player.playing.value ? 'M7 7h10v10H7z' : 'M8 6l10 6-10 6z'" />
              </svg>
              {{ player.playing.value ? "멈춤" : "길 따라가기" }}
            </button>
          </div>
          <StreetView v-if="viewing" class="street" :point="viewing">
            <p class="label">거리 보기 · {{ viewing.placeName }}</p>
          </StreetView>
        </div>

        <!-- 일정은 노선도처럼. 일차마다 지도 핀·경로와 같은 색의 선 위에 장소를 번호 핀으로 꿴다 -->
        <div class="days">
          <section
            v-for="{ day, places, km, timed } in days"
            :key="day"
            :style="{ '--c': `var(--pin-${day <= 7 ? day : 1})` }"
          >
            <!-- 일차 머리: 일차 색 선 아래 왼쪽에 일차, 오른쪽에 몇 곳·거리 -->
            <h2>
              {{ day }}일차
              <span class="label"
                >{{ places.length }}곳<template v-if="km > 0">
                  · {{ formatDistance(km) }}</template
                ></span
              >
            </h2>
            <ol>
              <li
                v-for="(p, i) in places"
                :key="p.visitOrder"
                class="stop"
                :class="{ active: player.current.value === p }"
                @click="show(p)"
              >
                <button type="button" class="pin" :aria-label="p.placeName + ' 지도에서 보기'">
                  {{ i + 1 }}
                </button>
                <span v-if="timed" class="label time">{{ p.visitTime?.slice(0, 5) }}</span>
                <span class="body">
                  <strong>{{ p.placeName }}</strong>
                  <span v-if="p.stayMinutes" class="label">{{ p.stayMinutes }}분 머묾</span>
                  <span v-if="p.memo" class="memo">{{ p.memo }}</span>
                  <a
                    class="label route"
                    :href="kakaoRouteUrl(p.placeName, p)"
                    target="_blank"
                    rel="noopener"
                    @click.stop
                    >길찾기 <ArrowIcon
                  /></a>
                </span>
                <img
                  v-if="p.imageUrl"
                  :src="p.imageUrl"
                  alt=""
                  loading="lazy"
                  @error="($event.target as HTMLImageElement).hidden = true"
                />
              </li>
            </ol>
          </section>
          <p v-if="course.items.some((item) => item.imageUrl)" class="label credit">
            사진: 한국관광공사
          </p>
        </div>
      </template>
    </article>

    <CommentSection v-if="course" target="courses" :id="course.courseId" />
  </div>
</template>

<style scoped>
.course {
  padding-bottom: 64px;
}
/* 홈의 히어로처럼 먹선이 상단바 바로 아래에 붙는다 */
.detail {
  overflow-wrap: anywhere;
  word-break: keep-all;
}
h1 {
  margin: 0;
}
p {
  margin: 0;
}
/* 머리 첫 줄: 뒤로 · 게시판 · 시·도 · 해시태그. 링크는 가리키면 먹색 */
.crumbs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 10px;
}
.crumbs a:hover {
  color: var(--color-text);
  text-decoration: underline;
}
/* 뒤로: 쪽 넘김과 같은 작은 먹선 네모 */
.back {
  width: 28px;
  height: 28px;
  min-height: 0;
  margin-right: 2px;
  padding: 0;
}
.lede p.label {
  color: var(--color-text-secondary);
  white-space: normal;
}
/* 큰 숫자: 위아래 얇은 선 사이에 명조 숫자와 고정폭 단위. 칸 사이는 세로 선 */
.stats {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 0;
  width: 100%;
  margin: 10px 0 6px;
  padding: 14px 0;
  border-block: 1px solid var(--color-border);
  list-style: none;
}
.stats li {
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding-inline: 16px;
  border-left: 1px solid var(--color-border);
}
.stats li:first-child {
  padding-left: 0;
  border-left: 0;
}
.stats b {
  font-family: var(--font-display);
  font-size: clamp(var(--text-2xl), 3vw, var(--text-3xl));
  letter-spacing: -0.03em;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
.bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px 16px;
  width: 100%;
}
.main {
  gap: 8px;
}
/* 구역 머리의 링크 버튼에 붙는 위 여백(main.css)은 이 줄에서는 뺀다 */
.bar .btn {
  margin-top: 0;
}
/* 도구: 아이콘만 든 붙은 먹선 네모 */
.tools {
  display: flex;
}
.tools :deep(.tool),
.tool {
  min-width: 40px;
  padding: 0 11px;
}
.tools > * + * {
  margin-left: -1px;
}
.del {
  color: var(--color-danger);
}
.del:hover:where(:not(:disabled)) {
  background: var(--color-danger);
  border-color: var(--color-danger);
  color: var(--color-surface);
}
/* 채운 아이콘: 누른 좋아요, 따라가기의 세모·네모 */
.icon.full {
  fill: currentColor;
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
/* 길 따라가기: 지도 왼쪽 아래에 얹은 종이색 먹선 버튼 */
.play {
  position: absolute;
  bottom: 12px;
  left: 12px;
  z-index: 1;
  background: var(--color-bg);
}
.street p {
  margin-bottom: 8px;
}

/* 일정: 일차마다 색 선 위에 번호 핀. 이 화면의 본문이라 넓은 화면에서는 글자와 사진이 함께 커진다 */
.days {
  display: grid;
  gap: 40px;
}
/* 일차 머리: 지도 경로와 같은 색의 굵은 선 아래에 일차 이름과 몇 곳·거리 */
h2 {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 10px;
  margin: 0 0 4px;
  padding-top: 10px;
  border-top: 2px solid var(--c);
  color: var(--c);
  font-size: var(--text-lg);
}
ol {
  margin: 0;
  padding: 0;
  list-style: none;
}
.stop {
  --name: clamp(var(--text-lg), 1.5vw, var(--text-xl));
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 14px 0;
  cursor: pointer;
}
/* 핀과 다음 핀을 잇는 일차 색 선 */
.stop:not(:last-child)::before {
  position: absolute;
  top: calc(14px + var(--pin-top) + 28px);
  bottom: calc(-14px - var(--pin-top));
  left: 13px;
  width: 2px;
  background: var(--c);
  content: "";
}
/* 번호 핀: 지도 핀과 같은 색의 동그라미. 장소 이름 첫 줄의 가운데 높이에 둔다 */
.stop {
  --pin-top: calc((var(--name) * 1.35 - 28px) / 2);
}
.pin {
  flex: none;
  width: 28px;
  height: 28px;
  min-height: 0;
  margin-top: var(--pin-top);
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--c);
  color: var(--color-surface);
  font-size: var(--text-2xs);
  font-weight: 700;
  letter-spacing: 0;
  transition: box-shadow 0.3s ease;
}
.pin:hover:where(:not(:disabled)) {
  background: var(--c);
  color: var(--color-surface);
}
/* 시간표의 시간 칸. 장소 이름 첫 줄과 같은 줄 높이로 맞춘다 */
.time {
  flex: none;
  width: 5ch;
  margin-right: -2px;
  color: var(--color-text);
  font-weight: 700;
  line-height: calc(var(--name) * 1.35);
  letter-spacing: 0.02em;
  font-variant-numeric: tabular-nums;
}
.body {
  display: grid;
  flex: 1;
  justify-items: start;
  gap: 3px;
}
.stop strong {
  font-family: var(--font-display);
  font-size: var(--name);
  letter-spacing: -0.02em;
  line-height: 1.35;
}
.memo {
  max-width: 34em;
  color: var(--color-text-secondary);
  font-size: clamp(var(--text-sm), 1.05vw, var(--text-md));
  white-space: pre-wrap;
}
.route {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 6px;
  color: var(--color-text-muted);
}
.route:hover {
  color: var(--color-text);
}
.route svg {
  width: 13px;
  height: 13px;
}
/* 사진은 칸 너비에 맞춰 커진다 */
.stop img {
  flex: none;
  width: clamp(88px, 27%, 232px);
  aspect-ratio: 3 / 2;
  margin-top: 4px;
  object-fit: cover;
  filter: var(--filter-photo);
}
/* 가리키거나 따라가는 중인 장소: 핀에 테를 두르고 이름에 밑줄 */
.stop:hover .pin,
.stop.active .pin {
  box-shadow:
    0 0 0 3px var(--color-bg),
    0 0 0 4px var(--c);
}
.stop.active strong {
  text-decoration: underline;
  text-decoration-color: var(--c);
  text-decoration-thickness: 2px;
  text-underline-offset: 5px;
}
.credit {
  color: var(--color-text-muted);
}

/* 넓은 화면: 왼쪽 칸에 머리와 일정, 오른쪽 두 칸에 지도. 지도는 일정을 내리는 동안 상단바 아래에 붙는다 */
@media (min-width: 1101px) {
  /* 윗줄은 머리 높이만큼만, 남는 높이는 일정 줄이 갖는다 */
  .detail {
    grid-template-rows: auto 1fr;
  }
  .detail > .days {
    grid-row: 2;
    grid-column: 1;
    margin-top: 16px;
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
</style>
