<script setup lang="ts">
import { nextTick, computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import KakaoMap from "@/components/KakaoMap.vue";
import PlaceSearch from "@/components/PlaceSearch.vue";
import { SIDO, SIDO_CENTERS, type SidoCode } from "@/constants/sido";
import type { PlaceResult, Point } from "@/lib/kakaoMaps";
import { formatDistance, routeKm } from "@/lib/distance";
import { useAuthStore } from "@/stores/auth";
import { getCourse, updateCourse, createCourse, type NewCourse } from "@/api/courses";
import { toApiError } from "@/api/http";
import type { AiCourseResponse } from "@/api/ai";
import { getPlacePost, type PlacePostSummary } from "@/api/placePosts";
import { useItinerary, domestic, MAX_DAYS, MAX_PLACES } from "./useItinerary";
import AiRecommendPanel from "./AiRecommendPanel.vue";
import RecommendedPlaces from "./RecommendedPlaces.vue";

const router = useRouter();
const route = useRoute();
const props = defineProps<{
  editId?: string | null | string[];
  placePostId?: string | null | string[];
  copyFrom?: string | null | string[];
}>();
const {
  load,
  days,
  active,
  stops,
  full,
  addDay,
  removeDay,
  addPlace,
  movePlace,
  removePlace,
  items,
} = useItinerary();
const title = ref("");
const sido = ref<SidoCode>();
const visibility = ref<NewCourse["visibility"]>("PUBLIC");
const tags = ref<string[]>([]);
const tag = ref("");
const center = ref<Point>(SIDO_CENTERS["47"]);
const selection = ref<Point>();
const name = ref("");
const saving = ref(false);
const errors = ref<Record<string, string>>({});
const message = ref("");
const day = computed(() => days.value[active.value]!);
// 일차 안에서만 더한 직선 거리. 장소를 넣고 빼거나 순서를 바꾸면 다시 계산된다.
const dayKm = computed(() => routeKm(day.value));
const totalKm = computed(() => days.value.reduce((sum, list) => sum + routeKm(list), 0));
const offset = computed(() =>
  days.value.slice(0, active.value).reduce((sum, list) => sum + list.length, 0),
);
watch(sido, (code) => {
  if (code) center.value = { ...SIDO_CENTERS[code] };
  selection.value = undefined;
  errors.value.point = "";
});
const loading = ref(false);
const loadError = ref("");
watch(
  () => props.editId,
  async (id, _, cleanup) => {
    loadError.value = "";
    errors.value = {};
    message.value = "";
    name.value = "";
    tag.value = "";
    selection.value = undefined;
    load([]);
    title.value = "";
    tags.value = [];
    visibility.value = "PUBLIC";
    sido.value = undefined;
    loading.value = false;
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
    title.value = course.title;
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
function applyAi(result: AiCourseResponse) {
  load(result.items);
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
/** 검색에서 고른 장소를 지도에서 누른 것처럼 채운다. 일차에 추가하는 것은 사용자가 한다. */
function pickPlace(place: PlaceResult) {
  select(place);
  if (!selection.value) return;
  selection.value = { lat: place.lat, lng: place.lng };
  name.value = place.name.slice(0, 50);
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
function addTag() {
  const value = tag.value.trim().replace(/^#/, "");
  errors.value.hashtags = "";
  if (!value || /\s/.test(value) || value.length > 20 || tags.value.length >= 5) {
    errors.value.hashtags = "공백 없이 1~20자로 최대 5개까지 입력하세요.";
    return false;
  }
  if (!tags.value.includes(value)) tags.value.push(value);
  tag.value = "";
  return true;
}
function placeError(index: number) {
  return Object.entries(errors.value).find(([key]) =>
    key.startsWith("items[" + (offset.value + index) + "]."),
  )?.[1];
}
async function save() {
  if (saving.value || loading.value || loadError.value) return;
  message.value = "";
  errors.value = {};
  if (tag.value.trim() && !addTag()) return;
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
  <p v-if="loading" class="wrap maker" role="status">길을 불러오는 중…</p>
  <section v-else-if="loadError" class="wrap maker">
    <p role="alert">{{ loadError }}</p>
    <RouterLink to="/board?tab=course">길 목록으로</RouterLink>
  </section>
  <form v-else class="wrap maker" @submit.prevent="save">
    <fieldset :disabled="saving">
      <header class="row">
        <h1>{{ editId ? "길 수정" : "길 만들기" }}</h1>
        <span class="muted"
          >{{ days.length }}일 · {{ stops.length }} / {{ MAX_PLACES }}곳<template
            v-if="totalKm > 0"
          >
            · 이동 약 {{ formatDistance(totalKm) }}</template
          ></span
        >
        <button type="button" :aria-expanded="aiOpen" @click="aiOpen = !aiOpen">
          AI 추천 받기
        </button>
        <button class="pri" type="submit">
          {{ saving ? "저장 중…" : editId ? "수정 저장" : "길 저장" }}
        </button>
      </header>
      <p v-if="message" role="alert">{{ message }}</p>
      <div class="meta card">
        <label
          >길 제목<input
            v-model="title"
            maxlength="100"
            placeholder="예) 구미에서 보내는 이틀"
            required
          /><small>{{ errors.title }}</small></label
        >
        <label
          >시·도<select v-model="sido" required>
            <option disabled :value="undefined">지역 선택</option>
            <option v-for="(label, code) in SIDO" :key="code" :value="code">
              {{ label }}
            </option></select
          ><small>{{ errors.sidoCode }}</small></label
        >
        <label
          >공개 범위<select v-model="visibility">
            <option value="PUBLIC">전체 공개</option>
            <option value="PRIVATE">나만 보기</option>
          </select></label
        >
        <div>
          <label
            >해시태그<input
              v-model="tag"
              :disabled="tags.length === 5"
              placeholder="입력 후 Enter · 최대 5개"
              @keydown.enter.prevent="!$event.isComposing && addTag()"
          /></label>
          <small>{{ errors.hashtags }}</small>
          <div class="row">
            <button
              v-for="(t, i) in tags"
              :key="t"
              type="button"
              class="chip"
              :aria-label="t + ' 삭제'"
              @click="tags.splice(i, 1)"
            >
              #{{ t }} ×
            </button>
          </div>
        </div>
      </div>
      <AiRecommendPanel
        v-if="aiOpen"
        :sido-code="sido"
        :days="days.length"
        :places="aiPlaces"
        @apply="applyAi"
      />
      <div class="workspace">
        <section class="map">
          <KakaoMap :center="center" :points="stops" :selection="selection" @select="select" />
          <div class="card entry">
            <PlaceSearch :disabled="full" @pick="pickPlace" />
            <p v-if="full">장소는 최대 30곳까지 추가할 수 있어요.</p>
            <p v-else-if="selection">
              선택 위치 · {{ selection.lat.toFixed(5) }}, {{ selection.lng.toFixed(5) }}
            </p>
            <p v-else>장소를 검색하거나, 지도에서 위치를 누르고 장소 이름을 입력하세요.</p>
            <div class="row">
              <input
                v-model="name"
                aria-label="장소 이름"
                placeholder="장소 이름"
                maxlength="50"
                :disabled="full"
                @keydown.enter.prevent="!$event.isComposing && append()"
              />
              <button
                v-if="selection || name"
                type="button"
                @click="
                  selection = undefined;
                  name = '';
                  errors.point = '';
                "
              >
                취소
              </button>
              <button
                type="button"
                class="add"
                :disabled="full || !selection || !name.trim()"
                @click="append"
              >
                {{ active + 1 }}일차에 추가
              </button>
            </div>
            <small role="alert">{{ errors.point }}</small>
          </div>
        </section>
        <section class="plan" aria-label="방문 일정">
          <div class="row">
            <h2>방문 일정</h2>
            <button type="button" :disabled="days.length >= MAX_DAYS" @click="addDay">
              + 날짜 추가
            </button>
            <button
              v-if="days.length > 1 && !days[days.length - 1]?.length"
              type="button"
              @click="removeDay"
            >
              {{ days.length }}일차 삭제
            </button>
          </div>
          <div class="row tabs">
            <button
              v-for="(list, d) in days"
              :key="d"
              type="button"
              :aria-pressed="active === d"
              @click="
                active = d;
                if (list[0]) focus(list[0]);
              "
            >
              {{ d + 1 }}일차 · {{ list.length }}
            </button>
          </div>
          <p v-if="dayKm > 0" class="muted distance">
            {{ active + 1 }}일차 이동 거리 약 {{ formatDistance(dayKm) }} (직선 거리)
          </p>
          <small role="alert">{{ errors.items }}</small>
          <p v-if="!day.length" class="empty">
            {{ active + 1 }}일차 첫 장소를 지도에서 골라 주세요.
          </p>
          <article v-for="(p, i) in day" :key="p.key" class="card" @click="focus(p)">
            <div class="row">
              <button type="button" class="number" :aria-label="p.placeName + ' 지도에서 보기'">
                {{ i + 1 }}
              </button>
              <input
                v-model="p.placeName"
                maxlength="50"
                required
                :aria-label="i + 1 + '번째 장소 이름'"
              />
              <button
                type="button"
                aria-label="위로"
                :disabled="i === 0"
                @click.stop="movePlace(active, i, i - 1)"
              >
                ↑
              </button>
              <button
                type="button"
                aria-label="아래로"
                :disabled="i === day.length - 1"
                @click.stop="movePlace(active, i, i + 1)"
              >
                ↓
              </button>
              <button type="button" aria-label="장소 삭제" @click.stop="removePlace(active, i)">
                ×
              </button>
            </div>
            <div class="row times">
              <label>방문 시간<input type="time" v-model="p.visitTime" /></label>
              <label
                >소요 시간(분)<input type="number" min="1" max="32767" v-model="p.stayMinutes"
              /></label>
            </div>
            <textarea
              v-model="p.memo"
              rows="2"
              maxlength="500"
              aria-label="장소 설명"
              placeholder="메모를 남겨 보세요"
            ></textarea>
            <small>{{ placeError(i) }}</small>
          </article>
        </section>
      </div>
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
  padding-block: 32px 60px;
}
fieldset {
  margin: 0;
  border: 0;
  padding: 0;
}
h1,
h2 {
  margin: 0;
}
header {
  margin-bottom: 22px;
}
header button:first-of-type,
h2 + button {
  margin-left: auto;
}
.meta,
.workspace {
  display: grid;
  gap: 18px;
}
.meta {
  grid-template-columns: 2fr 1fr 1fr 1.5fr;
  align-items: start;
  margin-bottom: 24px;
}
label {
  display: block;
  font-weight: 600;
  font-size: 14px;
}
label input,
label select {
  display: block;
  margin-top: 5px;
  font-weight: 400;
  font-size: 16px;
}
.workspace {
  grid-template-columns: 1.25fr 1fr;
  align-items: start;
  gap: 24px;
}
.map {
  position: sticky;
  top: 16px;
  --map-height: clamp(320px, 50vh, 620px);
}
.entry,
article,
.tabs {
  margin-top: 14px;
}
.distance {
  margin: 10px 0 0;
}
.entry p {
  margin: 0 0 10px;
  font-size: 14px;
}
.row > input,
.times label {
  flex: 1;
}
.tabs button,
article button {
  padding: 0 11px;
}
.add,
.tabs [aria-pressed="true"],
.number {
  background: var(--indbg);
  color: white;
}
.number {
  border-radius: 50%;
  min-height: 34px;
  width: 34px;
}
.times {
  margin: 12px 0;
}
.empty {
  border: 1px dashed var(--line);
  border-radius: 14px;
  padding: 48px 12px;
  text-align: center;
  color: var(--mute);
}
small:not(:empty),
[role="alert"]:not(:empty) {
  display: block;
  color: var(--acc);
  margin-top: 6px;
}
.chip {
  margin-top: 8px;
  min-height: 32px;
}
@media (max-width: 900px) {
  .workspace {
    grid-template-columns: 1fr;
  }
  .map {
    position: static;
    --map-height: 310px;
  }
  .meta {
    grid-template-columns: 1fr 1fr;
  }
  .row {
    gap: 6px;
  }
  .entry .row > input {
    flex-basis: 100%;
  }
  article button {
    padding: 0 7px;
  }
}
@media (max-width: 480px) {
  .maker {
    padding-block: 20px;
  }
  .meta {
    gap: 10px;
  }
  .meta label:first-child,
  .meta > div {
    grid-column: 1/-1;
  }
  header span {
    order: 3;
    width: 100%;
  }
  article {
    padding: 10px;
  }
  .plan h2 {
    font-size: 21px;
  }
  .tabs button {
    padding: 0 8px;
  }
}
</style>
