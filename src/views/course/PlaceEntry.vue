<script setup lang="ts">
import PlaceSearch from "@/components/PlaceSearch.vue";
import type { PlaceResult, Point } from "@/lib/kakaoMaps";

// 장소 하나를 정하는 곳: 검색하거나 지도에서 고른 위치에 이름을 붙여 일차에 추가한다.
const name = defineModel<string>("name", { required: true });
defineProps<{
  /** 지도나 검색에서 고른 위치 */
  selection?: Point;
  /** 장소가 한도까지 찼다. */
  full: boolean;
  /** 추가할 일차(1부터) */
  day: number;
  error?: string;
}>();
defineEmits<{ pick: [place: PlaceResult]; add: []; cancel: [] }>();
</script>

<template>
  <div class="card entry">
    <PlaceSearch :disabled="full" @pick="$emit('pick', $event)" />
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
        @keydown.enter.prevent="!$event.isComposing && $emit('add')"
      />
      <button v-if="selection || name" type="button" @click="$emit('cancel')">취소</button>
      <button
        type="button"
        class="add"
        :disabled="full || !selection || !name.trim()"
        @click="$emit('add')"
      >
        {{ day }}일차에 추가
      </button>
    </div>
    <small role="alert">{{ error }}</small>
  </div>
</template>

<style scoped>
.entry {
  margin-top: 14px;
}
.entry p {
  margin: 0 0 10px;
  font-size: 14px;
}
.row > input {
  flex: 1;
}
.add {
  background: var(--indbg);
  color: white;
}
small:not(:empty) {
  display: block;
  color: var(--acc);
  margin-top: 6px;
}
@media (max-width: 900px) {
  .row {
    gap: 6px;
  }
  .row > input {
    flex-basis: 100%;
  }
}
</style>
