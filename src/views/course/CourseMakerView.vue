<script setup lang="ts">
import { nextTick, computed, onBeforeUnmount, ref, watch } from "vue";
import { onBeforeRouteLeave, RouterLink, useRoute, useRouter } from "vue-router";
import BaseMap from "@/components/BaseMap.vue";
import { SIDO_CENTERS, type SidoCode } from "@/constants/sido";
import type { PlaceResult, Point } from "@/lib/kakaoMaps";
import { formatDistance, routeKm } from "@/lib/distance";
import { useAuthStore } from "@/stores/auth";
import { getCourse, updateCourse, createCourse, type NewCourse } from "@/api/courses";
import { toApiError } from "@/api/http";
import type { AiCourseResponse } from "@/api/ai";
import { getPlacePost, type PlacePostSummary } from "@/api/placePosts";
import { useItinerary, domestic, MAX_PLACES } from "./useItinerary";
import { clearDraft, readDraft, writeDraft, type CourseDraft } from "./courseDraft";
import AiRecommendPanel from "./AiRecommendPanel.vue";
import CourseMetaForm from "./CourseMetaForm.vue";
import DayPlan from "./DayPlan.vue";
import PlaceEntry from "./PlaceEntry.vue";
import RecommendedPlaces from "./RecommendedPlaces.vue";

const router = useRouter();
const route = useRoute();
const props = defineProps<{
  editId?: string | null | string[];
  placePostId?: string | null | string[];
  copyFrom?: string | null | string[];
}>();
const plan = useItinerary();
const { load, days, active, stops, full, addPlace, items } = plan;
const meta = ref<InstanceType<typeof CourseMetaForm>>();
const title = ref("");
const sido = ref<SidoCode>();
const visibility = ref<NewCourse["visibility"]>("PUBLIC");
const tags = ref<string[]>([]);
const center = ref<Point>(SIDO_CENTERS["47"]);
const selection = ref<Point>();
const name = ref("");
const saving = ref(false);
const errors = ref<Record<string, string>>({});
const message = ref("");
// 일차 안에서만 더한 직선 거리의 합
const totalKm = computed(() => days.value.reduce((sum, list) => sum + routeKm(list), 0));
watch(sido, (code) => {
  if (code) center.value = { ...SIDO_CENTERS[code] };
  selection.value = undefined;
  errors.value.point = "";
  if (code) errors.value.sidoCode = "";
});
// 고친 항목의 오류 문구는 바로 지운다.
watch(title, (value) => {
  if (value.trim()) errors.value.title = "";
});
watch(
  () => stops.value.length,
  (count) => {
    if (count) errors.value.items = "";
  },
);

const isNew = computed(() => props.editId === undefined);
/** 지금 입력한 내용. 자동 저장과 고친 내용 확인에 쓴다. */
const snapshot = () => ({
  title: title.value,
  sidoCode: sido.value,
  visibility: visibility.value,
  hashtags: [...tags.value],
  items: items(),
});
/** 이전에 쓰다 만 길. 이어서 쓸지 지울지 고를 때까지 자동 저장을 멈춘다. */
const pendingDraft = ref<CourseDraft | null>(null);
/** 저장을 마쳤다. 화면을 떠나는 동안 다시 자동 저장하거나 묻지 않는다. */
let saved = false;
/** 수정 화면에서 불러온 원본. 고친 내용이 있는지 견줄 때 쓴다. */
const original = ref("");
/** 따라 하는 원래 길 */
const copied = ref<{ title: string; nickname: string }>();

function restoreDraft() {
  const draft = pendingDraft.value;
  if (!draft) return;
  title.value = draft.title;
  sido.value = draft.sidoCode;
  visibility.value = draft.visibility;
  tags.value = [...draft.hashtags];
  load(draft.items);
  copied.value = undefined;
  pendingDraft.value = null;
  void nextTick(() => {
    if (draft.items[0]) focus(draft.items[0]);
  });
}
function discardDraft() {
  clearDraft();
  pendingDraft.value = null;
}
// 새 길은 쓰는 동안 계속 브라우저에 저장한다. 비어 있으면 지운다.
watch(
  [title, sido, visibility, tags, days],
  () => {
    if (!isNew.value || pendingDraft.value || loading.value || saved) return;
    const now = snapshot();
    if (!now.title.trim() && !now.hashtags.length && !now.items.length) clearDraft();
    else writeDraft(now);
  },
  { deep: true },
);
// 수정 화면은 서버에 원본이 있으므로 자동 저장 대신 떠나기 전에 확인한다.
const dirty = () =>
  !isNew.value && !saved && original.value !== "" && JSON.stringify(snapshot()) !== original.value;
onBeforeRouteLeave(() => !dirty() || window.confirm("고친 내용을 저장하지 않고 나갈까요?"));
function warnBeforeUnload(event: BeforeUnloadEvent) {
  if (dirty()) event.preventDefault();
}
window.addEventListener("beforeunload", warnBeforeUnload);
onBeforeUnmount(() => window.removeEventListener("beforeunload", warnBeforeUnload));
const loading = ref(false);
const loadError = ref("");
watch(
  () => props.editId,
  async (id, _, cleanup) => {
    loadError.value = "";
    errors.value = {};
    message.value = "";
    name.value = "";
    selection.value = undefined;
    load([]);
    title.value = "";
    tags.value = [];
    visibility.value = "PUBLIC";
    sido.value = undefined;
    loading.value = false;
    original.value = "";
    copied.value = undefined;
    saved = false;
    pendingDraft.value = id === undefined ? readDraft() : null;
    if (id === undefined) {
      const controller = new AbortController();
      cleanup(() => controller.abort());
      await copyCourse(controller.signal);
      await addPostPlace(controller.signal);
      return;
    }
    if (typeof id !== "string" || !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
      loadError.value = "길 번호를 확인해 주세요.";
      return;
    }
    const auth = useAuthStore();
    const controller = new AbortController();
    cleanup(() => controller.abort());
    loading.value = true;
    try {
      const course = await getCourse(Number(id), controller.signal);
      if (controller.signal.aborted) return;
      if (course.author.memberId !== auth.member?.memberId) {
        loadError.value = "작성자만 수정할 수 있습니다.";
        return;
      }
      title.value = course.title;
      tags.value = [...course.hashtags];
      visibility.value = course.visibility;
      sido.value = course.sidoCode;
      load(course.items);
      await nextTick();
      if (!controller.signal.aborted && course.items[0]) focus(course.items[0]);
      original.value = JSON.stringify(snapshot());
      await addPostPlace(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted)
        loadError.value = toApiError(error)?.message ?? "길을 불러오지 못했습니다.";
    } finally {
      if (!controller.signal.aborted) loading.value = false;
    }
  },
  { immediate: true },
);
/** ?copyFrom=이 있으면 그 길의 내용을 새 길로 채운다. 저장하면 내 길이 새로 생긴다. */
async function copyCourse(signal: AbortSignal) {
  const raw = props.copyFrom;
  if (typeof raw !== "string" || !/^[1-9]\d*$/.test(raw)) return;
  loading.value = true;
  try {
    const course = await getCourse(Number(raw), signal);
    if (signal.aborted) return;
    // 제목은 비워 둔다. 같은 제목의 길이 생기지 않게 새로 짓게 한다.
    copied.value = { title: course.title, nickname: course.author.nickname };
    tags.value = [...course.hashtags];
    sido.value = course.sidoCode;
    load(course.items);
    await nextTick();
    if (course.items[0]) focus(course.items[0]);
  } catch {
    if (!signal.aborted) message.value = "따라 할 길을 불러오지 못했습니다. 새 길로 시작합니다.";
  } finally {
    if (!signal.aborted) loading.value = false;
  }
}
/** ?placePostId=가 있으면 그 글의 장소를 마지막 일차 끝에 추가한다. 저장해야 길에 반영된다. */
async function addPostPlace(signal?: AbortSignal) {
  const raw = props.placePostId;
  if (typeof raw !== "string" || !/^[1-9]\d*$/.test(raw)) return;
  try {
    const post = await getPlacePost(Number(raw), signal);
    if (signal?.aborted) return;
    active.value = days.value.length - 1;
    if (!addPlace(post, post.placeName)) {
      message.value = `‘${post.placeName}’을(를) 담지 못했습니다. 장소는 ${MAX_PLACES}곳까지, 이름은 50자까지 담을 수 있습니다.`;
      return;
    }
    if (!sido.value) sido.value = post.sidoCode;
    await nextTick();
    focus(post);
    // 새로고침할 때 같은 장소가 다시 담기지 않게 주소에서 지운다.
    const { placePostId: _, ...query } = route.query;
    await router.replace({ query });
  } catch {
    if (!signal?.aborted) message.value = "장소 추천 글을 불러오지 못해 장소를 담지 못했습니다.";
  }
}
const aiOpen = ref(false);
const aiPlaces = computed(() =>
  days.value.flatMap((list, d) => list.map((p) => ({ dayNo: d + 1, placeName: p.placeName }))),
);
/** AI가 채워 준 직후의 장소 목록. 그 뒤로 직접 고쳤는지 견줄 때 쓴다. */
const aiApplied = ref("");
const aiEdited = computed(
  () => aiApplied.value !== "" && JSON.stringify(items()) !== aiApplied.value,
);
function applyAi(result: AiCourseResponse) {
  load(result.items);
  aiApplied.value = JSON.stringify(items());
  // 사용자가 적어 둔 제목과 해시태그는 그대로 둔다.
  if (!title.value.trim() && result.title) title.value = result.title;
  if (tags.value.length === 0) tags.value = [...result.hashtags];
  selection.value = undefined;
  name.value = "";
  errors.value = {};
  if (result.items[0]) focus(result.items[0]);
}
/** 추천 장소를 선택한 일차 끝에 바로 담는다. */
function addRecommended(post: PlacePostSummary) {
  if (!addPlace(post, post.placeName)) {
    errors.value.point = "장소를 담지 못했습니다. 장소는 30곳까지 담을 수 있습니다.";
    return;
  }
  errors.value.items = "";
  focus(post);
}
/** 검색에서 고른 장소를 선택한 일차 끝에 바로 담는다. 이름은 장소 카드에서 고칠 수 있다. */
function pickPlace(place: PlaceResult) {
  if (!addPlace(place, place.name.slice(0, 50))) {
    errors.value.point = full.value
      ? "장소는 30곳까지 담을 수 있습니다."
      : "국내 위치의 장소만 담을 수 있습니다.";
    return;
  }
  cancelEntry();
  focus(place);
}
function select(p: Point) {
  if (saving.value || full.value) return;
  selection.value = domestic(p) ? p : undefined;
  errors.value.point = selection.value ? "" : "국내 위치를 선택해 주세요.";
}
function focus(p: Point) {
  center.value = { lat: p.lat, lng: p.lng };
}
function append() {
  if (!selection.value || !addPlace(selection.value, name.value)) {
    errors.value.point = "지도 위치와 장소 이름을 확인해 주세요.";
    return;
  }
  name.value = "";
  selection.value = undefined;
  errors.value = {};
  message.value = "";
}
function cancelEntry() {
  selection.value = undefined;
  name.value = "";
  errors.value.point = "";
}
async function save() {
  if (saving.value || loading.value || loadError.value) return;
  message.value = "";
  errors.value = {};
  // 입력칸에 쓰다 만 해시태그가 있으면 먼저 담는다.
  if (meta.value?.commitTag() === false) return;
  if (!title.value.trim()) errors.value.title = "길 제목을 입력해 주세요.";
  if (!sido.value) errors.value.sidoCode = "시·도를 선택해 주세요.";
  if (!stops.value.length) errors.value.items = "한 곳 이상 추가해 주세요.";
  if (selection.value || name.value.trim())
    errors.value.point = "입력 중인 장소를 추가하거나 취소해 주세요.";
  if (!sido.value || Object.values(errors.value).some(Boolean)) return;
  const payload = items();
  const invalid = payload.find(
    (p) =>
      !p.placeName ||
      (p.stayMinutes !== null &&
        (!Number.isInteger(p.stayMinutes) || p.stayMinutes < 1 || p.stayMinutes > 32767)),
  );
  if (invalid) {
    active.value = invalid.dayNo - 1;
    errors.value.items = "장소 이름과 소요 시간(1~32767분)을 확인해 주세요.";
    return;
  }
  saving.value = true;
  try {
    const body: NewCourse = {
      title: title.value.trim(),
      visibility: visibility.value,
      sidoCode: sido.value,
      hashtags: tags.value,
      items: payload,
    };
    const id =
      props.editId === undefined
        ? await createCourse(body)
        : (await updateCourse(Number(props.editId), body)).courseId;
    saved = true;
    if (isNew.value) clearDraft();
    await router.replace({ name: "course-detail", params: { id } });
  } catch (error) {
    const api = toApiError(error);
    message.value =
      api?.message ?? "길을 저장하지 못했습니다. 연결 상태를 확인한 뒤 다시 시도해 주세요.";
    let firstDay: number | undefined;
    for (const { field, reason } of api?.fieldErrors ?? []) {
      const key = field.startsWith("hashtags") ? "hashtags" : field;
      errors.value[key] = reason;
      const index = /^items\[(\d+)\]/.exec(field)?.[1];
      if (index) firstDay ??= payload[Number(index)]?.dayNo;
    }
    if (firstDay) active.value = firstDay - 1;
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <p v-if="loading" class="state" role="status">길을 불러오는 중…</p>
  <section v-else-if="loadError" class="state">
    <p role="alert">{{ loadError }}</p>
    <RouterLink class="btn" to="/board?tab=course">길 목록으로</RouterLink>
  </section>
  <!-- 읽는 화면(길 상세)과 같은 짜임. 왼쪽 칸에 길의 머리와 일정, 오른쪽 두 칸에 장소를 고르는 지도 -->
  <form v-else class="maker" @submit.prevent="save">
    <fieldset class="section" :disabled="saving">
      <header class="lede">
        <div class="crumbs">
          <button type="button" class="back" @click="router.back()">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m14 6-6 6 6 6" />
            </svg>
            <span class="sr-only">뒤로</span>
          </button>
          <RouterLink class="label" to="/board?tab=course">길 추천</RouterLink>
          <h1 class="label">· {{ editId ? "길 수정" : "길 만들기" }}</h1>
        </div>
        <CourseMetaForm
          ref="meta"
          v-model:title="title"
          v-model:sido="sido"
          v-model:visibility="visibility"
          v-model:tags="tags"
          :errors="errors"
        />
        <!-- 지금까지 그린 길의 크기: 며칠, 몇 곳, 얼마나 움직이는지 -->
        <ul class="stats">
          <li><b>{{ days.length }}</b><span class="label">일 일정</span></li>
          <li><b>{{ stops.length }}</b><span class="label">/ {{ MAX_PLACES }}곳</span></li>
          <li v-if="totalKm > 0">
            <b>{{ formatDistance(totalKm).replace(/[a-z]+$/, "") }}</b
            ><span class="label">{{ formatDistance(totalKm).replace(/^[\d.]+/, "") }} · 직선</span>
          </li>
        </ul>
        <div class="acts">
          <div class="row">
            <button type="button" :aria-expanded="aiOpen" @click="aiOpen = !aiOpen">
              AI 추천 받기
            </button>
            <button class="main" type="submit">
              {{ saving ? "저장 중…" : editId ? "수정 저장" : "길 저장" }}
            </button>
          </div>
        </div>
        <p v-if="message" role="alert">{{ message }}</p>
        <div v-if="pendingDraft" class="notice-bar" role="status">
          <span>
            작성하던 길이 있습니다:
            <strong>{{ pendingDraft.title || "제목 없는 길" }}</strong> ({{
              pendingDraft.items.length
            }}곳)
          </span>
          <button type="button" class="main" @click="restoreDraft">이어서 쓰기</button>
          <button type="button" class="quiet" @click="discardDraft">지우기</button>
        </div>
        <p v-if="copied" class="notice-bar">
          {{ copied.nickname }}님의 ‘{{ copied.title }}’을(를) 따라 하는 중입니다. 제목을 새로 지어
          주세요.
        </p>
        <AiRecommendPanel
          v-if="aiOpen"
          :sido-code="sido"
          :days="days.length"
          :places="aiPlaces"
          :edited="aiEdited"
          @apply="applyAi"
        />
      </header>

      <!-- 장소 고르기: 검색하거나 지도를 누른다. 넓은 화면에서는 일정을 쓰는 동안 따라 붙는다 -->
      <section class="stage">
        <PlaceEntry
          v-model:name="name"
          :selection="selection"
          :full="full"
          :day="active + 1"
          :error="errors.point"
          @pick="pickPlace"
          @add="append"
          @cancel="cancelEntry"
        />
        <div class="map">
          <BaseMap :center="center" :points="stops" :selection="selection" @select="select" />
        </div>
      </section>

      <DayPlan class="days" :plan="plan" :errors="errors" @focus="focus" />
    </fieldset>
    <fieldset :disabled="saving">
      <RecommendedPlaces
        :sido-code="sido"
        :added="stops"
        :full="full"
        :day="active + 1"
        @add="addRecommended"
      />
    </fieldset>
  </form>
</template>
<style scoped>
.maker {
  padding-bottom: 64px;
}
.state {
  display: grid;
  justify-items: start;
  gap: 12px;
  margin: 0 16px;
  padding-top: 12px;
  border-top: 1px solid var(--color-rule);
}
fieldset {
  min-width: 0;
  padding: 0;
  border: 0;
}
fieldset:not(.section) {
  margin: 0;
}
fieldset.section {
  margin-bottom: 0;
  /* fieldset에는 위 여백과 먹선이 바로 붙지 않아 다시 적는다 */
  padding-top: 12px;
  border-top: 1px solid var(--color-rule);
}
/* 화면 이름은 첫 줄의 라벨로 적는다 */
h1 {
  margin: 0;
}
.lede {
  gap: 12px;
}
.lede > * {
  width: 100%;
}
.stats {
  margin-block: 0;
}
/* 알림 줄: 쓰다 만 길, 따라 하는 길. 왼쪽에 황토 선 */
.notice-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 10px 0 10px 12px;
  border-left: 2px solid var(--color-selected-border);
  font-size: var(--text-sm);
}
.notice-bar span {
  flex: 1;
  min-width: 200px;
}
.notice-bar button {
  min-height: 32px;
  padding: 0 12px;
}

/* 지도 */
.stage {
  display: grid;
  gap: 12px;
  --map-height: clamp(300px, 46vh, 600px);
}
.map {
  position: relative;
}
/* 다른 지도처럼 빛바랜 색에 종이 결 */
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
[role="alert"]:not(:empty) {
  display: block;
}

/* 넓은 화면: 왼쪽 칸에 머리와 일정, 오른쪽 두 칸에 지도. 지도는 일정을 쓰는 동안 상단바 아래에 붙는다 */
@media (min-width: 1101px) {
  fieldset.section {
    grid-template-rows: auto 1fr;
  }
  fieldset.section > .days {
    grid-row: 2;
    grid-column: 1;
    margin-top: 8px;
  }
  fieldset.section > .stage {
    position: sticky;
    top: calc(var(--header-height) + 12px);
    grid-row: 1 / span 2;
    grid-column: 2 / 4;
    --map-height: calc(100vh - var(--header-height) - 190px);
  }
}
</style>
