<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { listCourses, type CourseSummary } from "@/api/courses";
import { listFreePosts, type FreePostSummary } from "@/api/freePosts";
import { listPlacePosts, type PlacePostSummary } from "@/api/placePosts";
import { CATEGORY_LABELS } from "@/api/types";
import BaseMap from "@/components/BaseMap.vue";
import AreaTabs from "@/components/AreaTabs.vue";
import ArrowIcon from "@/components/ArrowIcon.vue";
import { SIDO, readArea } from "@/constants/sido";
import HomeAiAsk from "./HomeAiAsk.vue";

const route = useRoute();

// 추천하는 길: 전체 인기 길 1~3위
const courses = ref<CourseSummary[]>();
const coursesFailed = ref(false);
const selected = ref(0);
const course = computed(() => courses.value?.[selected.value]);
function daysOf({ items }: CourseSummary) {
  return [...new Set(items.map((p) => p.dayNo))]
    .sort((a, b) => a - b)
    .map((day) => ({
      day,
      // index는 그 장소가 길의 items에서 몇 번째인지. 노선도에서 눌렀을 때 지도의 핀을 찾는 데 쓴다.
      stops: items
        .map((place, index) => ({ place, index }))
        .filter(({ place }) => place.dayNo === day)
        .sort((a, b) => a.place.visitOrder - b.place.visitOrder),
    }));
}

// 추천하는 길은 상단바 아래 한 화면을 채운다. 길은 제목을 눌러 바꾸고,
// 사진 더미는 그 길의 사진 안에서만 넘어간다.
const titles = ref<HTMLElement>();
/** 모든 길의 사진을 방문 순서대로 한 줄로. 길마다 사진이 있는 장소 넷까지. */
const shots = computed(() =>
  (courses.value ?? []).flatMap((c, courseIndex) => {
    const seen = new Set<string>();
    return [...c.items]
      .sort((a, b) => a.dayNo - b.dayNo || a.visitOrder - b.visitOrder)
      .filter((item) => item.imageUrl && !seen.has(item.imageUrl) && seen.add(item.imageUrl))
      .slice(0, 4)
      .map((item) => ({ courseIndex, item }));
  }),
);
/** 지금 보는 사진이 shots의 몇 번째인지 */
const step = ref(0);
/** 지금 길의 사진 더미와, 그중 맨 위에 올라온 사진 */
const pile = computed(() => shots.value.filter((shot) => shot.courseIndex === selected.value));
const top = computed(() => Math.max(0, pile.value.indexOf(shots.value[step.value]!)));
/** 노선도에서 고른, 사진이 없는 장소. 사진이 있는 장소는 그 사진이 맨 위로 올라오므로 따로 두지 않는다. */
const focused = ref<number>();
/** 지도에서 크게 띄울 핀: 노선도에서 고른 장소, 아니면 맨 위 사진의 장소 */
const highlight = computed(() => {
  if (focused.value !== undefined) return focused.value;
  const item = pile.value[top.value]?.item;
  return item ? course.value?.items.indexOf(item) : undefined;
});
// 사진이나 길이 바뀌면 지도는 다시 맨 위 사진의 장소를 띄운다.
watch([step, selected], () => (focused.value = undefined));
// 사진 더미. 맨 위 사진을 손으로 집어 끌 수 있고, 멀리 끌거나 휙 던지면 더미 밑으로 들어간다.
// (움직임의 짜임은 Vue Bits의 Stack을 참고했다: 흩어진 더미 배치, 끄는 쪽으로 기우는 사진, 던지면 밖으로 나갔다가 밑으로 들어가기)
/** 같은 사진에는 늘 같은 값이 나오는 0~1의 흩어짐 */
const scatter = (seed: number) => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
};
/** 이만큼 끌면 놓았을 때 밑으로 넘어간다(px) */
const THROW = 90;
const grab = reactive({
  /** 집은 사진이 pile의 몇 번째인지. 안 집었으면 -1 */
  card: -1,
  x: 0,
  y: 0,
  /** 손을 놓아 밖으로 날아가는 중 */
  flying: false,
});
/** 더미에서 k번째 사진의 자리. 사진마다 조금씩 어긋나게 놓이고, 뒤에 깔릴수록 작고 어둡다. */
function lay(k: number) {
  const count = pile.value.length;
  const depth = (k - top.value + count) % count;
  const rotate = (scatter(k + 3) - 0.5) * 16;
  if (grab.card === k)
    return {
      // 끄는 쪽으로 기울고 살짝 들린다.
      transform: `translate(${grab.x}px, ${grab.y}px) rotate(${rotate + Math.max(-14, Math.min(14, grab.x / 14))}deg) scale(1.04)`,
      zIndex: count + 1,
      transition: grab.flying ? "transform 0.28s ease-out" : "none",
      cursor: "grabbing",
    };
  return {
    transform: `translate(${(scatter(k + 1) - 0.5) * 34 + depth * 10}px, ${(scatter(k + 2) - 0.5) * 26 - depth * 9}px) rotate(${rotate}deg) scale(${1 - depth * 0.04})`,
    zIndex: count - depth,
    filter: depth ? `brightness(${1 - depth * 0.07})` : undefined,
    "--wait": `${(count - 1 - depth) * 80}ms`,
  };
}
let held: { startX: number; startY: number; moved: boolean; samples: [number, number, number][] };
function onGrab(event: PointerEvent) {
  if (event.button !== 0 || grab.card >= 0 || pile.value.length < 2) return;
  held = {
    startX: event.clientX,
    startY: event.clientY,
    moved: false,
    samples: [[event.clientX, event.clientY, event.timeStamp]],
  };
  window.addEventListener("pointermove", onDrag);
  window.addEventListener("pointerup", onRelease);
  window.addEventListener("pointercancel", onRelease);
}
function onDrag(event: PointerEvent) {
  const dx = event.clientX - held.startX;
  const dy = event.clientY - held.startY;
  // 조금 움직인 것은 누르기로 친다.
  if (!held.moved && Math.hypot(dx, dy) < 6) return;
  held.moved = true;
  Object.assign(grab, { card: top.value, x: dx, y: dy, flying: false });
  held.samples.push([event.clientX, event.clientY, event.timeStamp]);
  if (held.samples.length > 12) held.samples.shift();
}
function onRelease(event: PointerEvent) {
  window.removeEventListener("pointermove", onDrag);
  window.removeEventListener("pointerup", onRelease);
  window.removeEventListener("pointercancel", onRelease);
  if (!held.moved) return;
  const dx = event.clientX - held.startX;
  const dy = event.clientY - held.startY;
  // 놓기 직전 0.1초의 빠르기(px/초)
  const recent = held.samples.filter((sample) => event.timeStamp - sample[2] <= 100);
  const [first, last] = [recent[0], recent[recent.length - 1]];
  const seconds = first && last ? Math.max((last[2] - first[2]) / 1000, 0.008) : 1;
  const vx = first && last ? (last[0] - first[0]) / seconds : 0;
  const vy = first && last ? (last[1] - first[1]) / seconds : 0;
  const distance = Math.hypot(dx, dy);
  const flick = Math.hypot(vx, vy) > 600 && distance > 16 && vx * dx + vy * dy > 0;
  if (event.type !== "pointerup" || (distance < THROW && !flick)) {
    // 제자리로 튕겨 돌아간다.
    grab.card = -1;
    return;
  }
  // 끌던 쪽으로 더미 밖까지 날아갔다가, 다음 사진이 올라오면서 밑으로 들어간다.
  const reach = (Math.hypot(window.innerWidth, window.innerHeight) * 0.18 + 220) / distance;
  Object.assign(grab, { x: dx * reach, y: dy * reach, flying: true });
  setTimeout(() => {
    next();
    grab.card = -1;
  }, 260);
}
/** 끌고 난 뒤에 따라오는 click은 넘기기로 치지 않는다. */
function onTap() {
  if (held?.moved) return void (held.moved = false);
  next();
}
onBeforeUnmount(() => {
  window.removeEventListener("pointermove", onDrag);
  window.removeEventListener("pointerup", onRelease);
  window.removeEventListener("pointercancel", onRelease);
});
/** shots의 k번째 사진을 맨 위로 올린다. 그 사진의 길이 지금 길이 된다. */
function show(k: number) {
  const shot = shots.value[k];
  if (!shot) return;
  step.value = k;
  selected.value = shot.courseIndex;
}
/** 더미를 누르거나 던지면 지금 길의 다음 사진으로(끝이면 처음으로), 지도의 사진 핀을 누르면 그 장소의 사진으로 간다. */
function next() {
  const shot = pile.value[(top.value + 1) % pile.value.length];
  if (shot) show(shots.value.indexOf(shot));
}
function pick(index: number) {
  const item = course.value?.items[index];
  const k = shots.value.findIndex((shot) => shot.item === item);
  if (k >= 0) show(k);
}
/** 노선도의 장소를 누르면 지도에서 그 핀을 크게 띄운다. 사진이 있는 장소는 그 사진도 맨 위로 올린다. */
function locate(index: number) {
  const item = course.value?.items[index];
  const k = shots.value.findIndex((shot) => shot.item === item);
  if (k >= 0 && k !== step.value) return show(k);
  focused.value = k >= 0 ? undefined : index;
}
// 고른 길의 제목이 제목 줄 가운데에 오게 옆으로 민다.
watch(
  selected,
  (index) => {
    const row = titles.value;
    const title = row?.children[index] as HTMLElement | undefined;
    if (!row || !title) return;
    row.scrollTo?.({
      left: title.offsetLeft - (row.clientWidth - title.offsetWidth) / 2,
      behavior: "smooth",
    });
  },
  { flush: "post" },
);
/** 제목을 누르면 그 길의 첫 사진으로 간다. */
function go(index: number) {
  const first = shots.value.findIndex((shot) => shot.courseIndex === index);
  if (first >= 0) return show(first);
  selected.value = index;
}
// 길은 저절로도 넘어간다. 다음 차례 제목이 조금 더 진한 회색으로 왼쪽부터 차오르고,
// 다 차면(애니메이션이 끝나면) 그 길로 간다. 마지막 길 다음은 첫 길. 시간은 CSS의 --autoplay.
const upcoming = computed(() =>
  (courses.value?.length ?? 0) > 1 ? (selected.value + 1) % courses.value!.length : -1,
);
/** 방금까지 지금 길이었던 제목. 그 먹색만 서서히 회색으로 빠진다. */
const previous = ref(-1);
watch(selected, (_, old) => (previous.value = old));
// 히어로에 손을 대면(누르기, 끌기, 키보드) 차오르던 것을 처음으로 되돌리고, 손을 뗀 뒤 잠깐 쉬었다가 다시 차오른다.
// 보고 있던 것을 만지는 사이에 다음 길로 넘어가 버리지 않게 한다. 쉬는 시간은 CSS의 --rest.
/** 손을 댄 횟수. 바뀌면 차오르는 글자를 새로 그려 처음부터 다시 시작한다. */
const touched = ref(0);
/** 방금 손을 댔다. 다음 차오름은 잠깐 쉬었다가 시작한다. 저절로 넘어가면 풀린다. */
const resting = ref(false);
/** 누르고 있는 중. 그동안은 멈춰 있는다. */
const pressing = ref(false);
function touch() {
  touched.value++;
  resting.value = true;
}
function onPress() {
  touch();
  pressing.value = true;
  window.addEventListener("pointerup", onLift);
  window.addEventListener("pointercancel", onLift);
}
function onLift() {
  window.removeEventListener("pointerup", onLift);
  window.removeEventListener("pointercancel", onLift);
  pressing.value = false;
  // 손을 뗀 때부터 다시 센다.
  touch();
}
onBeforeUnmount(onLift);
/** 다 차서 저절로 넘어간다. 다음 길은 쉬지 않고 바로 차오르기 시작한다. */
function advance(index: number) {
  resting.value = false;
  go(index);
}

// 길은 제목, 사진 더미, 일정 글자에 가리지 않는 자리에 맞춘다. 넓은 화면은 더미가 오른쪽에, 좁은 화면은 아래에 있다.
const narrow = window.matchMedia?.("(max-width: 800px)").matches ?? false;
const padding = narrow
  ? { top: 150, bottom: 400, left: 40, right: 40 }
  : { top: 260, bottom: 200, left: window.innerWidth * 0.13, right: window.innerWidth * 0.38 };

async function loadCourses() {
  coursesFailed.value = false;
  try {
    courses.value = (await listCourses({ sort: "score", size: 3 })).items;
  } catch {
    coursesFailed.value = true;
  }
}
void loadCourses();

// 지역별 인기 장소: 지역 탭(?region=, ?sido=)에서 고른 곳의 장소 추천 글 1~3위
const area = computed(() => readArea(route.query));
const places = ref<PlacePostSummary[]>();
const placesFailed = ref(false);
/** 지역을 바꾼 뒤 새 글을 불러오는 중. 그동안 이전 글을 흐리게 남겨 화면 높이가 출렁이지 않게 한다. */
const placesLoading = ref(false);
watch(
  () => area.value.sidoCode,
  async (code, _, cleanup) => {
    const controller = new AbortController();
    cleanup(() => controller.abort());
    placesLoading.value = true;
    placesFailed.value = false;
    try {
      const page = await listPlacePosts(
        { sort: "score", size: 3, sidoCode: code },
        controller.signal,
      );
      if (!controller.signal.aborted) places.value = page.items;
    } catch {
      if (!controller.signal.aborted) placesFailed.value = true;
    } finally {
      if (!controller.signal.aborted) placesLoading.value = false;
    }
  },
  { immediate: true },
);

// 길 위의 이야기: 자유게시판 최신 글 8개. 아주 넓은 화면(1600px 초과)은 두 단으로 다 보이고, 그보다 좁으면 앞의 4개만
const stories = ref<FreePostSummary[]>();
const storiesFailed = ref(false);
async function loadStories() {
  storiesFailed.value = false;
  try {
    stories.value = (await listFreePosts({ size: 8 })).items;
  } catch {
    storiesFailed.value = true;
  }
}
void loadStories();
</script>

<template>
  <div class="home">
    <!-- 불러오지 못했거나 길이 하나도 없을 때의 대신 칸 -->
    <section v-if="coursesFailed || courses?.length === 0" class="section">
      <header class="lede">
        <h2>여행자가 그린 여행길</h2>
        <p>여행자들이 직접 짠 일정을 모아 보여 드립니다</p>
      </header>
      <div v-if="coursesFailed" class="empty">
        <p role="alert">인기 길을 불러오지 못했습니다.</p>
        <button type="button" @click="loadCourses">다시 시도</button>
      </div>
      <div v-else class="empty">
        <p>아직 올라온 길이 없습니다. 첫 길을 만들어 보세요.</p>
        <RouterLink class="btn" :to="{ name: 'course-maker' }"
          >길 만들기
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" /></svg
        ></RouterLink>
      </div>
    </section>

    <!-- 추천하는 길: 화면 가득 깔린 지도에는 작은 사진 핀을, 한쪽에는 그 길의 사진 더미를 둔다. 길은 제목을 눌러 바꾸고, 사진은 더미를 누르거나 던져 넘긴다 -->
    <section v-else class="showcase" aria-label="추천하는 길">
      <div
        v-if="course"
        class="stage"
        :class="{ pressing }"
        @pointerdown="onPress"
        @keydown="touch"
      >
        <header class="section marquee">
          <div class="lede">
            <h2>여행자가 그린 여행길</h2>
            <p>여행자들이 직접 짠 일정 가운데, 요즘 가장 사랑받는 세 갈래입니다</p>
          </div>
          <nav ref="titles" class="pager" aria-label="추천 길 선택">
            <button
              v-for="(c, index) in courses"
              :key="c.courseId"
              type="button"
              class="tab"
              :aria-pressed="index === selected"
              :class="{ was: index === previous }"
              @click="go(index)"
            >
              <span class="name"
                >{{ c.title
                }}<span
                  v-if="index === upcoming"
                  :key="`${selected}:${touched}`"
                  class="fill"
                  :class="{ rest: resting }"
                  aria-hidden="true"
                  @animationend="advance(index)"
                  >{{ c.title }}</span
                ></span
              ><sup class="label">{{ SIDO[c.sidoCode] }}</sup>
            </button>
          </nav>
        </header>

        <!-- 뒤에 넓게 깔린 지도 -->
        <div v-if="course.items[0]" class="backdrop">
          <BaseMap
            fit-route
            preview
            :center="course.items[0]"
            :points="course.items"
            :padding="padding"
            photo-pins
            drift
            :highlight="highlight"
            :prefetch="courses.filter((_, index) => index !== selected).map((c) => c.items)"
            @stop="pick"
          />
        </div>
        <!-- 지금 길의 사진 더미. 맨 위가 지금 장소이고, 누르면 다음 장소로 넘어간다. -->
        <div v-if="pile.length" :key="course.courseId" class="pile">
          <button
            type="button"
            aria-label="다음 장소 사진 보기"
            @pointerdown="onGrab"
            @click="onTap"
          >
            <span
              v-for="(shot, k) in pile"
              :key="shot.item.imageUrl"
              class="snap"
              :class="{ top: k === top, next: grab.card >= 0 && k === (top + 1) % pile.length }"
              :style="lay(k)"
            >
              <img
                :src="shot.item.imageUrl"
                alt=""
                @error="($event.target as HTMLImageElement).closest('span')!.hidden = true"
              />
              <!-- 사진 설명. 첫 줄: 어디. 둘째 줄: 왼쪽 끝에 언제, 오른쪽 끝에 몇 번째 사진인지 -->
              <span class="note">
                <strong>{{ shot.item.placeName }}</strong>
                <span class="meta">
                  <span class="when">
                    <span>{{ shot.item.dayNo }}일차</span>
                    <span v-if="shot.item.visitTime">{{ shot.item.visitTime.slice(0, 5) }}</span>
                  </span>
                  <span>{{ k + 1 }}/{{ pile.length }}</span>
                </span>
              </span>
            </span>
          </button>
        </div>

        <!-- 아래 줄: 왼쪽에 길 보기, 가운데에 몇 번째 길인지, 오른쪽에 노선 -->
        <footer class="caption">
          <!-- 몇 번째 길인지와 양 끝의 이전·다음 길 버튼. 끝에서는 반대쪽 끝으로 돈다 -->
          <div class="meta">
            <button
              type="button"
              class="step"
              aria-label="이전 길"
              @click="go((selected - 1 + courses.length) % courses.length)"
            >
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m14 6-6 6 6 6" />
              </svg>
            </button>
            <span class="label"
              >[ {{ selected + 1 }} / {{ courses.length }} ] {{ SIDO[course.sidoCode] }} · 장소
              {{ course.items.length }}곳 · 좋아요 {{ course.likeCount }}</span
            >
            <button
              type="button"
              class="step"
              aria-label="다음 길"
              @click="go((selected + 1) % courses.length)"
            >
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m10 6 6 6-6 6" />
              </svg>
            </button>
          </div>
          <!-- 일정은 노선도처럼. 일차마다 지도 핀·경로와 같은 색의 선 위에 장소를 점으로 꾴다 -->
          <ol class="days">
            <li
              v-for="d in daysOf(course)"
              :key="d.day"
              :style="{ '--c': `var(--pin-${d.day <= 7 ? d.day : 1})` }"
            >
              <span class="day">{{ d.day }}일차</span>
              <!-- 장소를 누르면 지도에서 그 핀이 커져 어디인지 알려 준다 -->
              <ol class="stops">
                <li
                  v-for="stop in d.stops"
                  :key="stop.index"
                  :class="{ on: highlight === stop.index }"
                >
                  <button
                    type="button"
                    :aria-pressed="highlight === stop.index"
                    @click="locate(stop.index)"
                  >
                    {{ stop.place.placeName }}
                  </button>
                </li>
              </ol>
            </li>
          </ol>
          <RouterLink class="btn" :to="{ name: 'course-detail', params: { id: course.courseId } }"
            >이 길 상세 보기 <ArrowIcon
          /></RouterLink>
        </footer>
      </div>
      <!-- 길을 불러오는 동안에도 히어로 자리(상단바 아래 한 화면)를 비워 둔다.
           작은 대신 칸을 그렸다가 히어로가 생기면 아래 구역이 화면 밖으로 밀려나 화면이 쪼그라들었다 펴진다. -->
      <div v-else class="stage pending">
        <p role="status">인기 길을 불러오는 중…</p>
      </div>
    </section>

    <!-- 지역별 인기 장소: 추천하는 길과 같은 짜임. 먹선, [ 라벨 ], 큰 명조 지역 이름, 아래에 종이 카드 세 장 -->
    <section class="section" aria-labelledby="places-title">
      <header class="lede">
        <h2 id="places-title">지역별 인기 장소</h2>
        <p>권역마다 사람들이 많이 찾은 곳</p>
        <RouterLink
          class="btn"
          :to="{
            name: 'board',
            query: { tab: 'place', region: area.region?.key, sido: area.sido },
          }"
          >더 보기 <ArrowIcon
        /></RouterLink>
      </header>
      <AreaTabs class="areas" />
      <p v-if="placesFailed" role="alert">인기 장소를 불러오지 못했습니다.</p>
      <p v-else-if="!places" role="status">인기 장소를 불러오는 중…</p>
      <p v-else-if="places.length === 0" class="muted">아직 추천 글이 없습니다.</p>
      <ol v-else class="places wide" :aria-busy="placesLoading">
        <li v-for="(post, index) in places" :key="post.postId">
          <!-- 종이 한 장 안에 사진 자리를 오목하게 파고, 아래에 글을 적는다(Vue Bits의 틀과 우물 카드 참고) -->
          <RouterLink
            class="place"
            :to="{ name: 'place-post-detail', params: { id: post.postId } }"
          >
            <!-- 사진이 없는 글은 같은 크기의 빈 자리에 장소 이름을 적는다. -->
            <span class="photo">
              <span class="blank" aria-hidden="true">{{ post.placeName }}</span>
              <img
                v-if="post.imageUrl"
                :src="post.imageUrl"
                alt=""
                loading="lazy"
                @error="($event.target as HTMLImageElement).hidden = true"
              />
            </span>
            <span class="text">
              <span class="label"
                >{{ String(index + 1).padStart(2, "0") }} · {{ CATEGORY_LABELS[post.category] }} ·
                {{ SIDO[post.sidoCode] }}</span
              >
              <strong>
                {{ post.title }}
                <ArrowIcon />
              </strong>
              <span class="summary">{{ post.summary }}</span>
            </span>
          </RouterLink>
        </li>
      </ol>
    </section>

    <!-- 길 위의 이야기: 같은 짜임. 카드 없이 얇은 선으로 나눈 목록 -->
    <section class="section" aria-labelledby="stories-title">
      <header class="lede">
        <h2 id="stories-title">길 위의 이야기</h2>
        <p>자유게시판에 막 올라온 글</p>
        <RouterLink class="btn" :to="{ name: 'board', query: { tab: 'free' } }"
          >더 보기 <ArrowIcon
        /></RouterLink>
      </header>
      <div v-if="storiesFailed">
        <p role="alert">자유게시판 글을 불러오지 못했습니다.</p>
        <button type="button" @click="loadStories">다시 시도</button>
      </div>
      <p v-else-if="!stories" role="status">자유게시판 글을 불러오는 중…</p>
      <p v-else-if="stories.length === 0" class="muted">아직 글이 없습니다.</p>
      <ol v-else class="stories">
        <li v-for="(post, index) in stories" :key="post.freePostId">
          <RouterLink :to="{ name: 'free-post-detail', params: { id: post.freePostId } }">
            <span class="label">{{ String(index + 1).padStart(2, "0") }}</span>
            <strong>{{ post.title }}</strong>
            <span class="label">{{ SIDO[post.sidoCode] }} · {{ post.author.nickname }}</span>
            <span class="label">{{ post.createdAt.slice(0, 10).replaceAll("-", ".") }}</span>
            <ArrowIcon />
          </RouterLink>
        </li>
      </ol>
    </section>

    <!-- 끝 구역: 한 문장을 채워 AI에게 길을 받는다 -->
    <HomeAiAsk />
  </div>
</template>

<style scoped>
/* 위 여백 없이 상단바 바로 아래에서 시작한다. 히어로는 한 화면을 채우고, 히어로 대신 나오는 구역은 먹선이 상단바에 붙는다 */
.home {
  /* 홈은 구역 사이를 다른 화면보다 넉넉히 띄운다 */
  --space-section: clamp(96px, 12.5vw, 250px);
}
/* 추천하는 길 */
.showcase {
  margin-bottom: var(--space-section);
}
.stage {
  /* 상단바 아래 남은 한 화면을 채운다 */
  position: relative;
  display: grid;
  grid-template-rows: auto 1fr auto;
  height: calc(100vh - var(--header-height));
  overflow: hidden;
}
/* 길을 불러오는 동안 비워 둔 히어로 자리. 오래 걸리면 가운데에 불러오는 중이 보인다 */
.stage.pending {
  place-items: center;
}
.stage.pending p {
  margin: 0;
  color: var(--color-text-muted);
}
/* 뒤에 화면 가득 깔린 지도 */
.backdrop {
  position: absolute;
  inset: 0;
  /* 지도 안의 핀이 사진 더미 위로 올라오지 않게 한 층으로 묶는다 */
  isolation: isolate;
  --map-height: 100%;
}
/* 인쇄물처럼 빛이 바랜 색 */
.backdrop :deep(canvas) {
  filter: sepia(0.16) saturate(0.88) contrast(0.96);
}
/* 종이 결을 깔고, 글자가 놓이는 위아래는 바탕색으로 풀어 준다 */
.backdrop::after {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(var(--color-bg) 70px, transparent 250px),
    linear-gradient(0deg, var(--color-bg) 40px, transparent 190px), var(--grain);
  content: "";
  /* 아래 지도의 사진 핀을 누를 수 있게 한다 */
  pointer-events: none;
}
.marquee,
.caption {
  position: relative;
  z-index: 1;
}
/* 히어로의 머리도 구역(.section)과 같은 짜임. 지도 위에 얹는다 */
.marquee {
  gap: 12px 16px;
  margin-bottom: 0;
}
.pager {
  display: flex;
  gap: clamp(20px, 3vw, 44px);
  padding: 2px 0 6px;
  overflow-x: auto;
  scrollbar-width: none;
}
.pager button {
  flex: none;
  gap: 0;
}
/* 새 길은 바로 먹색(다 차 있어 끊김이 없다), 나가는 길만 0.6초에 걸쳐 회색으로 */
.pager button[aria-pressed="true"] {
  transition: none;
}
.pager button.was {
  transition: color 0.6s ease;
}
/* 지역 태그는 제목보다 한참 약하게. 제목 색을 따라가되 옅게 */
.pager sup {
  margin-left: 8px;
  color: inherit;
  opacity: 0.5;
  vertical-align: super;
}
/* 저절로 넘김: 다음 차례 제목 위에 같은 글자를 겹치고 왼쪽부터 드러낸다 */
.stage {
  --autoplay: 8s;
  /* 손을 댄 뒤 다시 차오르기까지 쉬는 시간 */
  --rest: 4s;
}
.pager .name {
  position: relative;
  display: inline-block;
}
.fill {
  position: absolute;
  inset: 0;
  clip-path: inset(0 100% 0 0);
  /* 흐린 회색과 먹색 사이 1/3쯤 */
  color: color-mix(in srgb, var(--color-text) 30%, var(--color-text-disabled));
  animation: fill var(--autoplay) linear forwards;
}
@keyframes fill {
  to {
    clip-path: inset(0 0 0 0);
  }
}
/* 손을 댄 뒤에는 잠깐 쉬었다가 처음부터 다시 차오른다 */
.fill.rest {
  animation-delay: var(--rest);
}
/* 누르고 있는 동안은 멈춘다 */
.stage.pressing .fill {
  animation-play-state: paused;
}
/* 제목 줄이나 사진 더미를 보고 있는 동안은 멈춘다 */
.stage:has(.pager:hover, .pile:hover) .fill {
  animation-play-state: paused;
}
/* 동작 줄이기를 켠 사용자에게는 저절로 넘기지 않는다 */
@media (prefers-reduced-motion: reduce) {
  .fill {
    display: none;
  }
}
/* 사진 더미: 폴라로이드 몇 장을 한자리에 겹쳐 쌓는다 */
.pile {
  --size: clamp(240px, 23vw, 460px);
  /* 종이 테두리의 너비와, 사진과 글 사이의 여백 */
  --edge: calc(var(--size) * 0.035);
  --gap: calc(var(--size) * 0.042);
  position: absolute;
  /* 오른쪽 가운데. 제목 줄만큼 조금 내려 잡는다 */
  top: 54%;
  right: 7%;
  z-index: 1;
  transform: translateY(-50%);
}
.pile button {
  position: relative;
  display: block;
  width: var(--size);
  /* 테두리 + 사진 + 여백 + 글 두 줄(1.3 × 두 크기) + 여백 */
  height: calc(
    var(--size) - var(--edge) + var(--gap) * 2 + var(--size) * 0.008 + var(--size) * 0.052 * 1.3 +
      max(12px, var(--size) * 0.038) * 1.3
  );
  min-height: 0;
  padding: 0;
  border: 0;
  background: none;
  font-weight: 400;
  letter-spacing: 0;
  cursor: grab;
  /* 사진을 끌 때 화면이 같이 밀리거나 글자가 잡히지 않게 한다 */
  touch-action: none;
  user-select: none;
}
/* 네모난 초점 테두리는 삐딱한 사진과 어긋나 보인다. 키보드로 왔을 때는 맨 위 사진을 살짝 들어 알린다. */
.pile button:focus-visible {
  outline: none;
}
.pile button:focus-visible .snap {
  box-shadow:
    0 0 0 2px var(--color-focus-ring),
    0 16px 30px rgb(28 28 30 / 26%);
}
.snap {
  position: absolute;
  inset: 0;
  /* 위와 양옆의 테두리 너비는 같다 */
  padding: var(--edge) var(--edge) 0;
  background: var(--grain), var(--color-surface);
  box-shadow:
    0 1px 2px rgb(28 28 30 / 22%),
    0 16px 30px rgb(28 28 30 / 26%);
  /* 살짝 넘쳤다가 제자리로 돌아온다 */
  transition:
    transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1),
    filter 0.4s ease;
  /* 길이 바뀌면 뒤 장부터 차례로 떨어져 쌓인다 */
  animation: drop 0.6s cubic-bezier(0.34, 1.4, 0.64, 1) backwards;
  animation-delay: var(--wait);
}
@keyframes drop {
  from {
    opacity: 0;
    transform: translateY(-46px) rotate(10deg);
  }
}
.snap img {
  display: block;
  width: 100%;
  /* 브라우저의 그림 끌기가 끼어들지 않게 한다 */
  pointer-events: none;
  aspect-ratio: 1;
  object-fit: cover;
  filter: var(--filter-photo);
}
/* 사진 설명. 덜어 낼 것은 덜고, 남은 것은 한 서체와 두 크기로 한 격자에 맞춘다.
   - 글줄의 양 끝은 사진의 양 끝에 맞춘다.
   - 작은 글자(언제, 몇 번째)는 크기와 색이 같고 한 글줄에 놓는다. 혼자 떠 있는 글자를 두지 않는다.
   - 사진과 글 사이, 글과 종이 끝 사이의 여백은 같다. */
.note {
  display: grid;
  gap: calc(var(--size) * 0.008);
  padding-block: var(--gap);
  font-family: var(--font-body);
  font-variant-numeric: tabular-nums;
  line-height: 1.3;
  text-align: left;
}
/* 밑에 깔린 사진의 글자가 옆으로 삐져나와 보이지 않게, 맨 위 사진의 설명만 보인다.
   맨 위 사진을 끌어 옮기는 동안에는 그 밑에서 드러나는 다음 사진의 설명도 보인다 */
.snap:not(.top, .next) .note {
  visibility: hidden;
}
.note strong {
  overflow: hidden;
  color: var(--color-text);
  font-size: calc(var(--size) * 0.052);
  font-weight: 500;
  letter-spacing: -0.01em;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.note .meta {
  display: flex;
  justify-content: space-between;
  color: var(--color-text-muted);
  font-size: max(12px, calc(var(--size) * 0.038));
  letter-spacing: 0.01em;
}
.note .when {
  display: flex;
  gap: 0.7em;
}
.caption {
  /* 노선은 왼쪽 아래, 몇 번째 길인지는 가운데 아래, 길 보기는 오른쪽 아래 */
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  /* 가운데 칸은 지도와 사진 더미의 자리라, 맨 아래 칸에 둔다 */
  grid-row: 3;
  align-items: end;
  gap: 16px;
  padding: 0 16px 16px;
}
.caption > .btn {
  grid-row: 1;
  grid-column: 3;
  justify-self: end;
}
.caption > .meta {
  display: flex;
  grid-row: 1;
  grid-column: 2;
  align-items: center;
  gap: 16px;
}
/* 좁은 화면에서 글이 길면 양 끝 버튼을 밀어내지 않고 말줄임 */
.caption > .meta .label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
/* 이전·다음 길: 먹선 네모 버튼과 같은 말투의 작은 네모 */
.step {
  flex: none;
  width: 32px;
  height: 32px;
  min-height: 0;
  padding: 0;
}
.caption > .days {
  grid-row: 1;
  grid-column: 1;
  justify-self: start;
  min-width: 0;
  margin-top: 0;
}
.days,
.stops {
  margin: 0;
  padding: 0;
  list-style: none;
}
.days {
  display: grid;
  gap: 8px;
  margin-top: 6px;
}
.days > li {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  min-width: 0;
}
.day {
  flex: none;
  min-width: 3.2em;
  color: var(--c);
  font: 700 var(--text-2xs) / 1.5 var(--font-mono);
  letter-spacing: 0.06em;
}
/* 장소는 점 아래에 이름. 점과 점 사이를 일차 색 선으로 잇는다. 길면 가로로 넘겨 본다 */
.stops {
  display: flex;
  gap: 28px;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
}
.stops li {
  position: relative;
  flex: none;
  padding-top: 14px;
  font-size: var(--text-md);
}
.stops li::before {
  position: absolute;
  top: 2px;
  left: 0;
  z-index: 1;
  width: 9px;
  height: 9px;
  border: 2px solid var(--c);
  border-radius: 50%;
  background: var(--color-bg);
  content: "";
}
/* 장소 이름은 누를 수 있다. 버튼 틀은 지우고 글자만 남긴다 */
.stops button {
  min-height: 0;
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-text);
  font: inherit;
  letter-spacing: 0;
}
.stops button:hover {
  background: none;
  color: var(--color-text);
}
/* 가리키면 점이 옅게 차오른다. 누를 수 있음을 밑줄 없이 알린다 */
.stops li::before {
  transition: background 0.25s ease;
}
.stops li:has(button:hover)::before {
  background: color-mix(in srgb, var(--c) 50%, var(--color-bg));
}
/* 지도에서 크게 띄운 장소: 점을 일차 색으로 채우고 이름을 굵게 */
.stops li.on::before {
  background: var(--c);
}
.stops li.on button {
  font-weight: 700;
}
.stops li:not(:last-child)::after {
  position: absolute;
  top: 7px;
  right: -28px;
  left: 6px;
  height: 2px;
  background: var(--c);
  content: "";
}
.empty {
  display: grid;
  justify-items: start;
  gap: 10px;
}
.empty p {
  margin: 0;
}
/* 시·도 줄이 없는 권역에서도 그 자리를 비워 두어, 권역을 바꿀 때 아래 카드가 오르내리지 않게 한다 */
.areas {
  grid-template-rows: auto 28px;
}
.places {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
  transition: opacity 0.3s ease;
}
.places[aria-busy="true"] {
  opacity: 0.45;
}
/* 틀 없이 사진과 글이 페이지 위에 바로 놓인다 */
.place {
  display: grid;
  grid-template-rows: auto 1fr;
  height: 100%;
  color: var(--color-text);
  text-decoration: none;
  overflow-wrap: anywhere;
}
/* 사진 자리. 사진이 없으면 점 격자 위에 장소 이름 */
.photo {
  position: relative;
  display: grid;
  place-items: center;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  background:
    radial-gradient(var(--color-border-strong) 0.8px, transparent 1px) 0 0 / 13px 13px,
    var(--color-bg-subtle);
}
.blank {
  padding: 16px;
  text-align: center;
  color: var(--color-text-secondary);
  font-family: var(--font-display);
  font-size: var(--text-tab);
  font-weight: 700;
  letter-spacing: -0.02em;
}
.photo img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: var(--filter-photo);
  transition: transform 0.6s var(--ease-out);
}
.place:hover .photo img {
  transform: scale(1.03);
}
.text {
  display: grid;
  align-content: start;
  gap: 6px;
  padding-top: 14px;
}
.text strong {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
  /* 큰 권역 이름과 요약 사이를 잇는 중간 단계. 히어로 제목과 같은 명조 */
  font-family: var(--font-display);
  font-size: var(--text-lg);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.35;
}
/* 화살표는 흐리다가 가리키면 먹색 */
.text svg,
.stories svg {
  color: var(--color-text-muted);
  transition:
    transform 0.3s var(--ease-out),
    color 0.3s ease;
}
.place:hover .text svg,
.stories a:hover svg {
  color: var(--color-text);
}
.summary {
  display: -webkit-box;
  overflow: hidden;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  line-height: 1.55;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
/* 길 위의 이야기. 번호, 명조 제목, 지역과 글쓴이, 날짜, 화살표를 한 줄에. 줄 사이는 얇은 선 */
.stories {
  /* 두 단. 번호는 왼쪽 단 01–04, 오른쪽 단 05–08로 위에서 아래로 읽힌다 */
  display: grid;
  grid-template-rows: repeat(4, auto);
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  column-gap: 48px;
  margin: 0;
  padding: 0;
  list-style: none;
}
/* 각 단의 첫 줄을 빼고 위에 얇은 선 */
.stories li:not(:nth-child(4n + 1)) {
  border-top: 1px solid var(--color-border);
}
.stories a {
  display: grid;
  grid-template-columns: 3ch minmax(0, 1fr) auto 10ch 16px;
  align-items: baseline;
  gap: 24px;
  padding: 14px 0;
  color: var(--color-text);
  text-decoration: none;
}
.stories strong {
  overflow: hidden;
  font-family: var(--font-display);
  font-size: var(--text-lg);
  font-weight: 700;
  letter-spacing: -0.02em;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.stories svg {
  align-self: center;
}
/* 둘째~셋째 칸에 두 단이 비좁은 폭: 한 단에 앞의 4개만 */
@media (max-width: 1600px) {
  .stories {
    grid-template-rows: none;
    grid-auto-flow: row;
  }
  .stories li:nth-child(n + 5) {
    display: none;
  }
}
@media (max-width: 800px) {
  .places {
    grid-template-columns: 1fr;
  }
  /* 좁은 화면: 몇 번째 길인지는 윗줄, 아랫줄에 노선과 길 보기를 왼쪽·오른쪽으로 */
  .caption {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 8px 16px;
  }
  .caption > .meta {
    grid-row: 1;
    grid-column: 1 / -1;
    justify-content: space-between;
  }
  .caption > .btn {
    grid-row: 2;
    grid-column: 2;
  }
  .caption > .days {
    grid-row: 2;
  }
  /* 좁은 화면: 제목 아래에 지역과 글쓴이. 날짜는 나눠 쓸 자리가 없어 뺀다 */
  .stories a {
    grid-template-columns: 3ch minmax(0, 1fr) 16px;
    gap: 4px 12px;
  }
  .stories strong {
    white-space: normal;
  }
  .stories a > :nth-child(3) {
    grid-row: 2;
    grid-column: 2;
  }
  .stories a > :nth-child(4) {
    display: none;
  }
  .stories svg {
    grid-row: 1;
    grid-column: 3;
  }
  /* 좁은 화면: 더미를 아래쪽 가운데에 작게 */
  .pile {
    --size: 42vw;
    top: auto;
    right: 50%;
    bottom: 152px;
    transform: translateX(50%);
  }
}
</style>
