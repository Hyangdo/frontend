<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { toApiError } from "@/api/http";
import { listNotices, type NoticeSummary } from "@/api/notices";
import type { Page } from "@/api/types";
import { useAuthStore } from "@/stores/auth";

const auth = useAuthStore();
const route = useRoute();

const result = ref<Page<NoticeSummary>>();
const error = ref("");
const retry = ref(0);

const page = computed(() => {
  const value = Number(route.query.page);
  return Number.isInteger(value) && value > 0 ? value : 1;
});
const lastPage = computed(() =>
  result.value ? Math.max(1, Math.ceil(result.value.totalCount / result.value.size)) : 1,
);

watch(
  [page, retry],
  async ([current], _, cleanup) => {
    const controller = new AbortController();
    cleanup(() => controller.abort());
    result.value = undefined;
    error.value = "";
    try {
      const data = await listNotices({ page: current }, controller.signal);
      if (!controller.signal.aborted) result.value = data;
    } catch (e) {
      if (!controller.signal.aborted)
        error.value = toApiError(e)?.message ?? "공지를 불러오지 못했습니다.";
    }
  },
  { immediate: true },
);
</script>

<template>
  <section class="wrap notices">
    <div class="row">
      <h1>향도 공지사항</h1>
      <RouterLink v-if="auth.isAdmin" class="btn pri write" :to="{ name: 'notice-new' }"
        >공지 쓰기</RouterLink
      >
    </div>

    <div v-if="error">
      <p role="alert">{{ error }}</p>
      <button type="button" @click="retry++">다시 시도</button>
    </div>
    <p v-else-if="!result" role="status">공지를 불러오는 중…</p>
    <p v-else-if="result.items.length === 0" class="muted">아직 공지가 없습니다.</p>
    <template v-else>
      <ul class="card list">
        <li v-for="notice in result.items" :key="notice.noticeId">
          <RouterLink :to="{ name: 'notice-detail', params: { id: notice.noticeId } }">{{
            notice.title
          }}</RouterLink>
          <span class="muted">{{ notice.createdAt.slice(0, 10) }}</span>
        </li>
      </ul>
      <nav v-if="lastPage > 1" class="row pager" aria-label="페이지">
        <RouterLink v-if="page > 1" :to="{ query: { page: page - 1 } }">← 이전</RouterLink>
        <span class="muted">{{ page }} / {{ lastPage }}</span>
        <RouterLink v-if="page < lastPage" :to="{ query: { page: page + 1 } }">다음 →</RouterLink>
      </nav>
    </template>
  </section>
</template>

<style scoped>
.notices {
  max-width: 880px;
  padding-block: 32px 64px;
}
.write {
  margin-left: auto;
}
.list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.list li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 4px;
  border-bottom: 1px solid var(--line);
}
.list li:last-child {
  border-bottom: 0;
}
.list a {
  color: inherit;
  text-decoration: none;
  font-weight: 500;
}
.pager {
  justify-content: center;
  margin-top: 16px;
}
[role="alert"] {
  color: var(--acc);
}
</style>
