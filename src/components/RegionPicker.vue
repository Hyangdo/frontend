<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRegionStore } from "@/stores/region";

// 시·도 → 시·군·구 선택. v-model은 지역 코드(법정동 코드 앞 5자리)다.
const regionCode = defineModel<string | null>({ required: true });

const region = useRegionStore();
const sidoCode = ref("");
const failed = ref(false);

const sigunguList = computed(() => region.sigunguBySido[sidoCode.value] ?? []);

async function load(task: () => Promise<unknown>) {
  try {
    await task();
    failed.value = false;
  } catch {
    failed.value = true;
  }
}

void load(() => region.loadSido());

watch(
  regionCode,
  (code) => {
    if (code) sidoCode.value = code.slice(0, 2);
  },
  { immediate: true },
);

watch(
  sidoCode,
  (code) => {
    if (code) void load(() => region.loadSigungu(code));
  },
  { immediate: true },
);

function onSidoChange(event: Event) {
  sidoCode.value = (event.target as HTMLSelectElement).value;
  regionCode.value = null;
}

function onSigunguChange(event: Event) {
  regionCode.value = (event.target as HTMLSelectElement).value || null;
}
</script>

<template>
  <div class="region-picker">
    <select aria-label="시·도" :value="sidoCode" @change="onSidoChange">
      <option value="" disabled>시·도</option>
      <option v-for="sido in region.sidoList" :key="sido.sidoCode" :value="sido.sidoCode">
        {{ sido.sidoName }}
      </option>
    </select>
    <select
      aria-label="시·군·구"
      :value="regionCode ?? ''"
      :disabled="!sidoCode"
      @change="onSigunguChange"
    >
      <option value="" disabled>시·군·구</option>
      <option v-for="item in sigunguList" :key="item.regionCode" :value="item.regionCode">
        {{ item.sigunguName }}
      </option>
    </select>
    <p v-if="failed" class="error" role="alert">지역 목록을 불러오지 못했습니다.</p>
  </div>
</template>

<style scoped>
.region-picker {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.error {
  grid-column: 1 / -1;
  margin: 0;
  color: var(--acc);
  font-size: 14px;
}
</style>
