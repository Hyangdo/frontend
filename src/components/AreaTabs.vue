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
      <RouterLink class="tab" :to="to()" :aria-current="!area.region ? 'true' : undefined"
        >전체</RouterLink
      >
      <RouterLink
        class="tab"
        v-for="region in REGIONS"
        :key="region.key"
        :to="to(region.key)"
        :aria-current="area.region?.key === region.key ? 'true' : undefined"
        >{{ region.label }}</RouterLink
      >
    </nav>
    <nav v-if="area.region && area.region.codes.length > 1" class="sub" aria-label="시·도 선택">
      <RouterLink
        class="pill"
        :to="to(area.region.key)"
        :aria-current="!area.sido ? 'true' : undefined"
        >{{ area.region.label }} 전체</RouterLink
      >
      <RouterLink
        class="pill"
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
/* 권역은 큰 명조 탭, 시·도는 고정폭 필터. 좁은 화면에서는 줄을 바꿔, 고른 것이 화면 밖으로 숨지 않게 한다 */
nav {
  display: flex;
  flex-wrap: wrap;
  gap: 4px clamp(20px, 3vw, 44px);
}
.sub {
  gap: 4px 20px;
}
</style>
