<script setup lang="ts">
import { computed } from "vue";
import { RouterLink, useRoute } from "vue-router";

// 목록의 이전·다음 이동. 쪽 번호는 주소의 page 쿼리에 남긴다.
const props = defineProps<{ page: number; size: number; totalCount: number }>();
const route = useRoute();

const pages = computed(() => Math.ceil(props.totalCount / props.size));
const to = (page: number) => ({ path: route.path, query: { ...route.query, page } });
</script>

<template>
  <!-- 홈 히어로의 길 넘김과 같은 말투: 작은 먹선 네모 둘 사이에 [ 지금 / 전체 ] -->
  <nav v-if="page > 1 || page < pages" class="pager" aria-label="페이지">
    <RouterLink v-if="page > 1" class="btn" :to="to(page - 1)" aria-label="이전 쪽">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg>
    </RouterLink>
    <span v-else class="gap"></span>
    <span class="label">[ {{ page }} / {{ Math.max(pages, page) }} ]</span>
    <RouterLink v-if="page < pages" class="btn" :to="to(page + 1)" aria-label="다음 쪽">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m10 6 6 6-6 6" /></svg>
    </RouterLink>
    <span v-else class="gap"></span>
  </nav>
</template>

<style scoped>
.pager {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 16px;
}
/* 끝 쪽에서도 번호가 가운데에 있게 버튼 자리를 비워 둔다 */
.btn,
.gap {
  flex: none;
  width: 32px;
  height: 32px;
  min-height: 0;
  padding: 0;
}
.label {
  font-variant-numeric: tabular-nums;
}
</style>
