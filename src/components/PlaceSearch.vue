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
    <!-- 게시판 검색칸과 같은 말투: 틀 없이 먹선 밑줄 하나 -->
    <div class="bar">
      <input
        v-model="keyword"
        type="search"
        aria-label="장소 검색"
        placeholder="장소 이름으로 검색 (예: 금오산)"
        :disabled="disabled"
        @keydown.enter.prevent="!$event.isComposing && search()"
      />
      <button
        type="button"
        class="quiet"
        :disabled="disabled || loading || !keyword.trim()"
        @click="search"
      >
        {{ loading ? "찾는 중…" : "검색" }}
      </button>
    </div>
    <p v-if="failed" role="alert">장소를 검색하지 못했습니다. 지도를 눌러 위치를 정해 주세요.</p>
    <p v-else-if="results && results.length === 0" class="muted">검색 결과가 없습니다.</p>
    <ul v-else-if="results">
      <li v-for="place in results" :key="place.name + place.lat + place.lng">
        <button type="button" @click="pick(place)">
          <strong>{{ place.name }}</strong>
          <span class="label">{{ place.address }}</span>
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
.bar {
  display: flex;
  border-bottom: 1px solid var(--color-rule);
}
input {
  flex: 1;
  /* 밑줄까지 더해 옆의 버튼과 같은 40px */
  height: 39px;
  min-height: 0;
  padding-block: 0;
  padding-left: 0;
  border: 0;
  background: none;
}
.bar button {
  flex: none;
}
/* 네모난 초점 테두리 대신 밑줄을 황토색으로 굵게 */
.bar input:focus-visible {
  outline: none;
}
.bar:focus-within {
  border-bottom-color: var(--color-focus-ring);
  box-shadow: 0 1px 0 var(--color-focus-ring);
}
p {
  margin: 0;
}
/* 검색 결과: 얇은 선으로 나눈 줄. 누르면 그 장소를 고른다 */
ul {
  max-height: 240px;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}
li + li {
  border-top: 1px solid var(--color-border);
}
li button {
  display: grid;
  justify-items: start;
  justify-content: stretch;
  gap: 2px;
  width: 100%;
  height: auto;
  padding: 10px 8px;
  border: 0;
  font: inherit;
  letter-spacing: 0;
  text-align: left;
}
li .label {
  color: inherit;
  opacity: 0.7;
  white-space: normal;
}
[role="alert"] {
  color: var(--color-danger);
  font-size: var(--text-sm);
}
</style>
