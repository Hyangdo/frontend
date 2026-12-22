<script setup lang="ts">
import { ref } from "vue";
import { searchPlaces, type PlaceResult } from "@/lib/kakaoMaps";

// 장소 이름으로 찾아 위치를 고른다. 폼 안에 두므로 Enter가 폼을 제출하지 않게 막는다.
defineProps<{ disabled?: boolean }>();
const emit = defineEmits<{ pick: [place: PlaceResult] }>();

const keyword = ref("");
const results = ref<PlaceResult[]>();
const loading = ref(false);
const failed = ref(false);

async function search() {
  const value = keyword.value.trim();
  if (!value || loading.value) return;
  loading.value = true;
  failed.value = false;
  try {
    results.value = await searchPlaces(value);
  } catch {
    results.value = undefined;
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

function pick(place: PlaceResult) {
  emit("pick", place);
  results.value = undefined;
  keyword.value = "";
}
</script>

<template>
  <div class="place-search">
    <div class="row">
      <input
        v-model="keyword"
        type="search"
        aria-label="장소 검색"
        placeholder="장소 이름으로 검색 (예: 금오산)"
        :disabled="disabled"
        @keydown.enter.prevent="!$event.isComposing && search()"
      />
      <button type="button" :disabled="disabled || loading || !keyword.trim()" @click="search">
        {{ loading ? "찾는 중…" : "검색" }}
      </button>
    </div>
    <p v-if="failed" role="alert">장소를 검색하지 못했습니다. 지도를 눌러 위치를 정해 주세요.</p>
    <p v-else-if="results && results.length === 0" class="muted">검색 결과가 없습니다.</p>
    <ul v-else-if="results">
      <li v-for="place in results" :key="place.name + place.lat + place.lng">
        <button type="button" @click="pick(place)">
          <strong>{{ place.name }}</strong>
          <span class="muted">{{ place.address }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.place-search {
  display: grid;
  gap: 8px;
}
.row {
  flex-wrap: nowrap;
}
input {
  flex: 1;
}
p {
  margin: 0;
}
ul {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}
li button {
  display: grid;
  justify-items: start;
  justify-content: stretch;
  gap: 2px;
  width: 100%;
  height: auto;
  padding: 8px 12px;
  text-align: left;
}
li button:hover {
  border-color: var(--color-selected-border);
}
[role="alert"] {
  color: var(--color-danger);
  font-size: var(--text-sm);
}
</style>
