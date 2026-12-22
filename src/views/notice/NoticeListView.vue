<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { toApiError } from "@/api/http";
import LoadState from "@/components/LoadState.vue";
import PagerNav from "@/components/PagerNav.vue";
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

    <LoadState
      :loading="!result"
      :error="error"
      loading-text="공지를 불러오는 중…"
      empty-text="아직 공지가 없습니다."
      :empty="result?.items.length === 0"
      @retry="retry++"
    >
      <ul v-if="result?.items.length" class="card list">
        <li v-for="notice in result.items" :key="notice.noticeId">
          <RouterLink :to="{ name: 'notice-detail', params: { id: notice.noticeId } }">{{
            notice.title
          }}</RouterLink>
          <span class="muted">{{ notice.createdAt.slice(0, 10) }}</span>
        </li>
      </ul>
      <PagerNav
        v-if="result"
        class="pager"
        :page="result.page"
        :size="result.size"
        :total-count="result.totalCount"
      />
    </LoadState>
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
  border-bottom: 1px solid var(--color-border);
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
  margin-top: 16px;
}
</style>
