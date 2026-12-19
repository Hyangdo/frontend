<script setup lang="ts">
import { computed, ref, watch } from "vue";
import RegionPicker from "@/components/RegionPicker.vue";
import NaverMap from "@/components/NaverMap.vue";
import PlaceSearch from "./PlaceSearch.vue";
import { CATEGORY_LABELS, type Category } from "@/api/types";
import { MAX_COURSE_ITEMS, useCourseDraftStore, type DraftPlace } from "@/stores/courseDraft";
import { useRegionStore } from "@/stores/region";
import type { Point } from "@/lib/naverMaps";
import { downloadCourse } from "@/lib/downloadCourse";
const draft = useCourseDraftStore(),
  region = useRegionStore();
const lat = ref<number | "">(""),
  lng = ref<number | "">(""),
  name = ref(""),
  category = ref<Category>("ATTRACTION");
const message = ref(""),
  manual = ref<HTMLDetailsElement>(),
  focus = ref<Point>();
const district = computed(() => {
  const code = draft.regionCode;
  return code
    ? region.sigunguBySido[code.slice(0, 2)]?.find((r) => r.regionCode === code)
    : undefined;
});
const center = computed(
  () =>
    focus.value ??
    (district.value ? { lat: district.value.centerLat, lng: district.value.centerLng } : undefined),
);
watch(
  () => region.current,
  (current) => {
    if (!draft.regionCode && current && !draft.places.length) draft.regionCode = current.regionCode;
  },
  { immediate: true },
);
watch(
  () => draft.regionCode,
  () => {
    focus.value = undefined;
    lat.value = lng.value = "";
    message.value = "";
  },
);
const downloadable = computed(() => district.value && draft.toCourseFile());
function download() {
  if (downloadable.value) downloadCourse(downloadable.value);
}
function select(point: Point) {
  lat.value = Number(point.lat.toFixed(6));
  lng.value = Number(point.lng.toFixed(6));
  if (manual.value) manual.value.open = true;
}
function add(place: DraftPlace) {
  if (!district.value || !draft.addPlace(place)) {
    message.value = "지역, 장소 이름과 국내 좌표를 확인하세요.";
    return;
  }
  focus.value = { lat: place.lat, lng: place.lng };
  message.value = place.name + " · " + draft.places.length + "번째로 담았습니다.";
}
function addManual() {
  if (lat.value === "" || lng.value === "") return;
  add({ name: name.value.trim(), category: category.value, lat: lat.value, lng: lng.value });
  if (name.value.trim()) {
    name.value = "";
    lat.value = lng.value = "";
  }
}
</script>
<template>
  <div class="wrap maker">
    <div class="title">
      <h1>길 만들기</h1>
      <button class="pri" :disabled="!downloadable" @click="download">파일로 다운로드</button>
    </div>
    <p v-if="!downloadable" class="hint">
      길 이름과 여행 지역을 정하고 장소를 한 곳 이상 담으면 JSON 파일로 받을 수 있습니다.
    </p>
    <div class="meta">
      <label
        >길 이름<input v-model="draft.courseName" maxlength="50" placeholder="예) 구미 당일치기"
      /></label>
      <div>여행 지역<RegionPicker v-model="draft.regionCode" /></div>
    </div>
    <p v-if="draft.places.length" class="hint">
      지역을 바꿔도 담은 장소는 유지됩니다. 마지막으로 선택한 지역이 길의 대표 지역입니다.
    </p>
    <div class="columns">
      <PlaceSearch :region-code="draft.regionCode" :full="draft.isFull" @add="add" />
      <section class="card">
        <h2>내 길 <small>{{ draft.places.length }} / {{ MAX_COURSE_ITEMS }}</small></h2>
        <p v-if="!draft.places.length">방문할 장소를 담아 보세요.</p>
        <ol>
          <li v-for="(p, i) in draft.places" :key="i">
            <button class="place" @click="focus = { lat: p.lat, lng: p.lng }">{{ p.name }}</button>
            <div class="actions">
              <button aria-label="위로" :disabled="i === 0" @click="draft.movePlace(i, i - 1)">
                ↑
              </button>
              <button
                aria-label="아래로"
                :disabled="i === draft.places.length - 1"
                @click="draft.movePlace(i, i + 1)"
              >
                ↓
              </button>
              <button
                @click="
                  draft.removePlace(i);
                  message = '';
                  focus = undefined;
                "
              >
                삭제
              </button>
            </div>
          </li>
        </ol>
        <p role="status">{{ draft.isFull ? "최대 30곳까지 담을 수 있습니다." : message }}</p>
      </section>
      <section class="card">
        <h2>방문 지도</h2>
        <NaverMap v-if="center" :center="center" :points="draft.places" @select="select" />
        <p v-else>지역을 선택하면 지도가 표시됩니다.</p>
        <details ref="manual">
          <summary>장소 직접 추가</summary>
          <form @submit.prevent="addManual">
            <p>지도를 누르거나 위도와 경도를 입력하세요.</p>
            <input
              v-model="name"
              aria-label="직접 추가할 장소 이름"
              required
              maxlength="50"
              placeholder="장소 이름"
            />
            <select v-model="category" aria-label="직접 추가할 카테고리">
              <option v-for="(label, key) in CATEGORY_LABELS" :key="key" :value="key">
                {{ label }}
              </option>
            </select>
            <div class="actions">
              <input
                v-model.number="lat"
                aria-label="위도"
                placeholder="위도"
                type="number"
                step="any"
                min="33"
                max="39"
                required
              /><input
                v-model.number="lng"
                aria-label="경도"
                placeholder="경도"
                type="number"
                step="any"
                min="124"
                max="132"
                required
              />
            </div>
            <button :disabled="!district || draft.isFull || !name.trim()">직접 담기</button>
          </form>
        </details>
      </section>
    </div>
  </div>
</template>
<style scoped>
.title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.title h1 {
  margin: 0;
}
.maker {
  padding-block: 36px;
}
.meta,
.columns {
  display: grid;
  gap: 16px;
  margin-top: 20px;
  align-items: start;
}
.meta {
  grid-template-columns: 1fr 1fr;
  font-weight: 600;
}
.columns {
  grid-template-columns: 1fr 0.85fr 1.2fr;
}
small,
.hint,
p {
  color: var(--mute);
  font: 14px/1.6 var(--font-body);
}
ol {
  padding-left: 24px;
}
li {
  border-bottom: 1px solid var(--line);
  padding-bottom: 10px;
}
li::marker {
  color: var(--ind);
  font-weight: bold;
}
.place {
  border: none;
  color: var(--ind);
  padding: 0;
  font-weight: bold;
  overflow-wrap: anywhere;
  text-align: left;
}
.actions {
  display: flex;
  gap: 6px;
}
.actions button {
  padding-inline: 12px;
}
details {
  margin-top: 14px;
}
summary {
  cursor: pointer;
  font-weight: 600;
  color: var(--ind);
}
form {
  display: grid;
  gap: 8px;
}
@media (max-width: 980px) {
  .columns {
    grid-template-columns: 1fr 1fr;
  }
  .columns section:last-child {
    grid-column: 1/-1;
  }
}
@media (max-width: 640px) {
  .meta,
  .columns {
    grid-template-columns: 1fr;
  }
}
</style>
