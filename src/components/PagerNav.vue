<script setup lang="ts">
import { computed } from "vue";
import { RouterLink, useRoute } from "vue-router";

// 목록의 이전·다음 이동. 쪽 번호는 주소의 page 쿼리에 남긴다.
const props = defineProps<{ page: number; size: number; totalCount: number }>();
const route = useRoute();

const hasNext = computed(() => props.page * props.size < props.totalCount);
const to = (page: number) => ({ path: route.path, query: { ...route.query, page } });
</script>

<template>
  <nav v-if="page > 1 || hasNext" class="row pager" aria-label="페이지">
    <RouterLink v-if="page > 1" :to="to(page - 1)">← 이전</RouterLink>
    <span>{{ page }}쪽</span>
    <RouterLink v-if="hasNext" :to="to(page + 1)">다음 →</RouterLink>
  </nav>
</template>

<style scoped>
.pager {
  justify-content: center;
}
</style>
