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
  <section class="plan" aria-label="방문 일정">
    <div class="row">
      <h2>방문 일정</h2>
      <button type="button" :disabled="days.length >= MAX_DAYS" @click="addDay">+ 날짜 추가</button>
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
        @click="selectDay(d)"
      >
        {{ d + 1 }}일차 · {{ list.length }}
      </button>
    </div>
    <p v-if="dayKm > 0" class="muted distance">
      {{ active + 1 }}일차 이동 거리 약 {{ formatDistance(dayKm) }} (직선 거리)
    </p>
    <small role="alert">{{ errors.items }}</small>
    <p v-if="!day.length" class="empty">{{ active + 1 }}일차 첫 장소를 지도에서 골라 주세요.</p>
    <article v-for="(p, i) in day" :key="p.key" class="card" @click="emit('focus', p)">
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
        <button type="button" aria-label="장소 삭제" @click.stop="removePlace(active, i)">×</button>
      </div>
      <select
        v-if="days.length > 1"
        class="move"
        :aria-label="p.placeName + ' 다른 일차로 옮기기'"
        @click.stop
        @change="moveToDay(i, $event)"
      >
        <option value="">다른 일차로 옮기기</option>
        <template v-for="(_, d) in days" :key="d">
          <option v-if="d !== active" :value="d">{{ d + 1 }}일차로</option>
        </template>
      </select>
      <div class="row times">
        <label>방문 시간<input v-model="p.visitTime" type="time" /></label>
        <label
          >소요 시간(분)<input v-model="p.stayMinutes" type="number" min="1" max="32767"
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
</template>

<style scoped>
h2 {
  margin: 0;
}
h2 + button {
  margin-left: auto;
}
article,
.tabs {
  margin-top: 14px;
}
.distance {
  margin: 10px 0 0;
}
label {
  display: block;
  font-weight: 600;
  font-size: var(--text-sm);
}
label input {
  display: block;
  margin-top: 5px;
  font-weight: 400;
  font-size: var(--text-md);
}
.row > input,
.times label {
  flex: 1;
}
.tabs button,
article button {
  padding: 0 11px;
}
.tabs [aria-pressed="true"],
.number {
  background: var(--color-action-primary);
  color: var(--color-on-action-primary);
}
.number {
  border-radius: 50%;
  min-height: 34px;
  width: 34px;
}
.times {
  margin: 12px 0;
}
.move {
  margin-top: 12px;
  font-size: var(--text-sm);
}
.empty {
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-lg);
  padding: 48px 12px;
  text-align: center;
  color: var(--color-text-muted);
}
@media (max-width: 900px) {
  .row {
    gap: 6px;
  }
  article button {
    padding: 0 7px;
  }
}
@media (max-width: 480px) {
  article {
    padding: 10px;
  }
  h2 {
    font-size: var(--text-xl);
  }
  .tabs button {
    padding: 0 8px;
  }
}
</style>
