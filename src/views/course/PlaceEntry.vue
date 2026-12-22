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
  <div class="entry">
    <PlaceSearch :disabled="full" @pick="$emit('pick', $event)" />
    <div class="row">
      <input
        v-model="name"
        class="pen"
        aria-label="장소 이름"
        placeholder="지도를 눌러 고른 자리의 이름"
        maxlength="50"
        :disabled="full"
        @keydown.enter.prevent="!$event.isComposing && $emit('add')"
      />
      <button v-if="selection || name" type="button" class="quiet" @click="$emit('cancel')">
        취소
      </button>
      <button
        type="button"
        class="add main"
        :disabled="full || !selection || !name.trim()"
        @click="$emit('add')"
      >
        {{ day }}일차에 추가
      </button>
    </div>
    <p v-if="full" class="label">장소는 최대 30곳까지 추가할 수 있어요.</p>
    <p v-else-if="selection" class="label">
      선택 위치 · {{ selection.lat.toFixed(5) }}, {{ selection.lng.toFixed(5) }}
    </p>
    <p v-else class="label">
      검색 결과를 누르면 바로 담깁니다. 지도에서 위치를 누르고 이름을 입력해도 됩니다.
    </p>
    <small role="alert">{{ error }}</small>
  </div>
</template>

<style scoped>
.entry {
  display: grid;
  gap: 8px;
}
.entry p {
  margin: 0;
  color: var(--color-text-muted);
  white-space: normal;
}
.row {
  flex-wrap: nowrap;
  gap: 8px;
}
.row > input {
  flex: 1;
}
small:empty {
  display: none;
}
@media (max-width: 800px) {
  .row {
    flex-wrap: wrap;
  }
  .row > input {
    flex-basis: 100%;
  }
}
</style>
