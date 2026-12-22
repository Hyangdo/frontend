<script setup lang="ts">
import { computed } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { REGIONS, SIDO, readArea } from "@/constants/sido";

// 지역 고르기. 권역을 고르고, 시·도가 둘 이상인 권역은 아래에서 시·도로 더 좁힌다.
// 고른 값은 주소의 region과 sido에 남긴다. 지역이 바뀌면 첫 쪽으로 돌아간다.
const route = useRoute();
const area = computed(() => readArea(route.query));

function to(region?: string, sido?: string) {
  return { path: route.path, query: { ...route.query, region, sido, page: undefined } };
}
</script>

<template>
  <div class="area-tabs">
    <nav aria-label="권역 선택">
      <RouterLink :to="to()" :aria-current="!area.region ? 'true' : undefined">전체</RouterLink>
      <RouterLink
        v-for="region in REGIONS"
        :key="region.key"
        :to="to(region.key)"
        :aria-current="area.region?.key === region.key ? 'true' : undefined"
        >{{ region.label }}</RouterLink
      >
    </nav>
    <nav v-if="area.region && area.region.codes.length > 1" class="sub" aria-label="시·도 선택">
      <RouterLink :to="to(area.region.key)" :aria-current="!area.sido ? 'true' : undefined"
        >{{ area.region.label }} 전체</RouterLink
      >
      <RouterLink
        v-for="code in area.region.codes"
        :key="code"
        :to="to(area.region.key, code)"
        :aria-current="area.sido === code ? 'true' : undefined"
        >{{ SIDO[code] }}</RouterLink
      >
    </nav>
  </div>
</template>

<style scoped>
.area-tabs {
  display: grid;
  gap: 8px;
}
nav {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
a {
  padding: 8px 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
  text-decoration: none;
  background: var(--color-surface);
}
.sub a {
  padding: 5px 12px;
  font-size: var(--text-sm);
}
a[aria-current] {
  background: var(--color-action-primary);
  color: var(--color-on-action-primary);
}
</style>
