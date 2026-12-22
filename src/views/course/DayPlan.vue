<script setup lang="ts">
import { computed } from "vue";
import { formatDistance, routeKm } from "@/lib/distance";
import type { Point } from "@/lib/kakaoMaps";
import { MAX_DAYS, type useItinerary } from "./useItinerary";

// 일차별 방문 일정: 날짜 추가·삭제, 일차 탭, 장소 카드(이름, 순서, 시간, 메모)
const props = defineProps<{
  plan: ReturnType<typeof useItinerary>;
  /** 저장할 때 생긴 오류. items는 일정 전체, items[n].xxx는 n번째 장소의 오류다. */
  errors: Record<string, string>;
}>();
const emit = defineEmits<{ focus: [point: Point] }>();

const { days, active, addDay, removeDay, movePlace, movePlaceToDay, removePlace } = props.plan;
const day = computed(() => days.value[active.value]!);
// 일차 안에서만 더한 직선 거리. 장소를 넣고 빼거나 순서를 바꾸면 다시 계산된다.
const dayKm = computed(() => routeKm(day.value));
/** 선택한 일차보다 앞선 일차들의 장소 수. 서버 오류의 items[n]을 일차 안 순서로 바꿀 때 쓴다. */
const offset = computed(() =>
  days.value.slice(0, active.value).reduce((sum, list) => sum + list.length, 0),
);
function placeError(index: number) {
  return Object.entries(props.errors).find(([key]) =>
    key.startsWith("items[" + (offset.value + index) + "]."),
  )?.[1];
}
/** 고른 일차 끝으로 옮긴다. 고른 뒤에는 선택 상자를 안내 문구로 되돌린다. */
function moveToDay(index: number, event: Event) {
  const select = event.target as HTMLSelectElement;
  if (select.value !== "") movePlaceToDay(active.value, index, Number(select.value));
  select.value = "";
}
function selectDay(index: number) {
  active.value = index;
  const first = days.value[index]?.[0];
  if (first) emit("focus", first);
}
</script>

<template>
  <!-- 읽는 화면의 노선도와 같은 모양으로 쓴다. 일차를 고르고, 그 일차 색의 세로 선 위에 장소를 차례로 꿴다 -->
  <section
    class="plan"
    aria-label="방문 일정"
    :style="{ '--c': `var(--pin-${active < 7 ? active + 1 : 1})` }"
  >
    <div class="head">
      <h2>방문 일정</h2>
      <button type="button" :disabled="days.length >= MAX_DAYS" @click="addDay">
        날짜 추가
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
      </button>
      <button
        v-if="days.length > 1 && !days[days.length - 1]?.length"
        type="button"
        class="quiet"
        @click="removeDay"
      >
        {{ days.length }}일차 삭제
      </button>
    </div>
    <!-- 일차 고르기: 붙은 먹선 버튼. 고른 일차를 먹으로 채운다 -->
    <div class="tabs">
      <button
        v-for="(list, d) in days"
        :key="d"
        type="button"
        :aria-pressed="active === d"
        @click="selectDay(d)"
      >
        {{ d + 1 }}일차 · {{ list.length }}
      </button>
    </div>
    <!-- 고른 일차의 머리: 지도 경로와 같은 색의 굵은 선 아래 일차 이름과 거리 -->
    <h3>
      {{ active + 1 }}일차
      <span class="label"
        >{{ day.length }}곳<template v-if="dayKm > 0">
          · {{ formatDistance(dayKm) }} (직선 거리)</template
        ></span
      >
    </h3>
    <small role="alert">{{ errors.items }}</small>
    <p v-if="!day.length" class="empty">{{ active + 1 }}일차 첫 장소를 지도에서 골라 주세요.</p>
    <article v-for="(p, i) in day" :key="p.key" @click="emit('focus', p)">
      <button type="button" class="pin" :aria-label="p.placeName + ' 지도에서 보기'">
        {{ i + 1 }}
      </button>
      <div class="body">
        <div class="name">
          <input
            v-model="p.placeName"
            class="pen"
            maxlength="50"
            required
            :aria-label="i + 1 + '번째 장소 이름'"
          />
          <!-- 순서 바꾸기와 지우기: 아이콘만 든 붙은 네모 -->
          <div class="tools">
            <button
              type="button"
              class="tool"
              aria-label="위로"
              :disabled="i === 0"
              @click.stop="movePlace(active, i, i - 1)"
            >
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m6 14 6-6 6 6" />
              </svg>
            </button>
            <button
              type="button"
              class="tool"
              aria-label="아래로"
              :disabled="i === day.length - 1"
              @click.stop="movePlace(active, i, i + 1)"
            >
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m6 10 6 6 6-6" />
              </svg>
            </button>
            <button
              type="button"
              class="tool del"
              aria-label="장소 삭제"
              @click.stop="removePlace(active, i)"
            >
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
        </div>
        <div class="times">
          <label
            ><span class="label">방문 시간</span><input v-model="p.visitTime" type="time"
          /></label>
          <label
            ><span class="label">머무는 시간(분)</span
            ><input v-model="p.stayMinutes" type="number" min="1" max="32767"
          /></label>
          <select
            v-if="days.length > 1"
            class="pick move"
            :aria-label="p.placeName + ' 다른 일차로 옮기기'"
            @click.stop
            @change="moveToDay(i, $event)"
          >
            <option value="">다른 일차로 옮기기</option>
            <template v-for="(_, d) in days" :key="d">
              <option v-if="d !== active" :value="d">{{ d + 1 }}일차로</option>
            </template>
          </select>
        </div>
        <textarea
          v-model="p.memo"
          class="pen"
          rows="1"
          maxlength="500"
          aria-label="장소 설명"
          placeholder="메모를 남겨 보세요"
        ></textarea>
        <small>{{ placeError(i) }}</small>
      </div>
    </article>
  </section>
</template>

<style scoped>
.plan {
  display: grid;
  gap: 12px;
}
.head {
  display: flex;
  align-items: center;
  gap: 8px;
}
h2 {
  margin: 0 auto 0 0;
  font-size: var(--text-xl);
}
.tabs {
  display: flex;
  flex-wrap: wrap;
}
.tabs button {
  margin: 0 -1px -1px 0;
  padding: 0 12px;
}
/* 일차 머리: 읽는 화면과 같다 */
h3 {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 10px;
  margin: 8px 0 0;
  padding-top: 10px;
  border-top: 2px solid var(--c);
  color: var(--c);
  font-size: var(--text-lg);
}
.empty {
  margin: 0;
  padding: 40px 12px;
  border: 1px dashed var(--color-border-strong);
  color: var(--color-text-muted);
  text-align: center;
}
/* 장소 한 곳: 번호 핀과 그 옆의 입력칸들. 핀과 다음 핀을 일차 색 선으로 잇는다 */
article {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 10px 0;
  cursor: pointer;
}
article:not(:last-child)::before {
  position: absolute;
  top: 44px;
  bottom: -16px;
  left: 13px;
  width: 2px;
  background: var(--c);
  content: "";
}
.pin {
  flex: none;
  width: 28px;
  height: 28px;
  min-height: 0;
  margin-top: 6px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--c);
  color: var(--color-surface);
  font-size: var(--text-2xs);
  font-weight: 700;
  letter-spacing: 0;
}
.pin:hover:where(:not(:disabled)) {
  background: var(--c);
  color: var(--color-surface);
}
.body {
  display: grid;
  flex: 1;
  gap: 8px;
}
.name {
  display: flex;
  align-items: center;
  gap: 10px;
}
.name input {
  flex: 1;
  font-family: var(--font-display);
  font-size: var(--text-lg);
  font-weight: 700;
  letter-spacing: -0.02em;
}
.tool {
  min-width: 32px;
  min-height: 32px;
  padding: 0 7px;
}
.times {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 8px 12px;
}
.times label {
  display: grid;
  gap: 2px;
}
.times .label {
  color: var(--color-text-muted);
}
.times input {
  width: 9.5em;
  min-height: 36px;
  padding: 4px 8px;
  font-size: var(--text-sm);
}
.move {
  min-height: 36px;
}
textarea.pen {
  min-height: 0;
  padding: 6px 0;
  font-size: var(--text-sm);
  line-height: 1.6;
}
small:empty {
  display: none;
}
</style>
