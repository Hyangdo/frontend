<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink, RouterView, useRoute } from "vue-router";
import { toApiError } from "@/api/http";
import LoadState from "@/components/LoadState.vue";
import ArrowIcon from "@/components/ArrowIcon.vue";
import PagerNav from "@/components/PagerNav.vue";
import { getNotice, listNotices, type NoticeSummary } from "@/api/notices";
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

// 첫 쪽의 가장 새 공지는 크게 보여준다. 목록에는 본문이 없어 그 공지만 상세를 불러 앞부분을 덧붙인다.
const lead = computed(() => (page.value === 1 ? result.value?.items[0] : undefined));
const rest = computed(() => result.value?.items.slice(lead.value ? 1 : 0) ?? []);
const excerpt = ref("");
watch(
  () => lead.value?.noticeId,
  async (id, _, cleanup) => {
    excerpt.value = "";
    if (id === undefined) return;
    const controller = new AbortController();
    cleanup(() => controller.abort());
    try {
      const { content } = await getNotice(id, controller.signal);
      if (!controller.signal.aborted) excerpt.value = content;
    } catch {
      // 앞부분을 못 불러오면 제목만 보여준다.
    }
  },
  { immediate: true },
);
/** 공지를 목록 위 팝업으로 연다. 보던 쪽이 바뀌지 않게 쿼리를 그대로 가져간다. */
const open = (id: number) => ({ name: "notice-detail", params: { id }, query: route.query });
const day = (dateTime: string) => dateTime.slice(0, 10).replaceAll("-", ".");
</script>

<template>
  <!-- 홈의 구역과 같은 짜임. 먹선 아래 왼쪽에 제목과 설명, 오른쪽에 가장 새 공지를 크게, 그 아래 나머지 목록 -->
  <section class="section notices">
    <header class="lede">
      <h1>공지</h1>
      <p>향도가 알리는 소식과 안내</p>
      <RouterLink v-if="auth.isAdmin" class="btn" :to="{ name: 'notice-new' }"
        >공지 쓰기
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 5v14M5 12h14" /></svg
      ></RouterLink>
    </header>

    <LoadState
      :loading="!result"
      :error="error"
      loading-text="공지를 불러오는 중…"
      empty-text="아직 공지가 없습니다."
      :empty="result?.items.length === 0"
      @retry="retry++"
    >
      <div v-if="result?.items.length" class="body">
        <RouterLink v-if="lead" class="lead" :to="open(lead.noticeId)">
          <span class="label">새 공지 · {{ day(lead.createdAt) }}</span>
          <strong>{{ lead.title }}</strong>
          <span v-if="excerpt" class="excerpt">{{ excerpt }}</span>
          <span class="btn">읽기 <ArrowIcon /></span>
        </RouterLink>
        <ol v-if="rest.length" class="list">
          <li v-for="notice in rest" :key="notice.noticeId">
            <RouterLink :to="open(notice.noticeId)">
              <span class="label">{{ day(notice.createdAt) }}</span>
              <strong>{{ notice.title }}</strong>
              <ArrowIcon />
            </RouterLink>
          </li>
        </ol>
        <PagerNav
          class="pager"
          :page="result.page"
          :size="result.size"
          :total-count="result.totalCount"
        />
      </div>
    </LoadState>

    <!-- 공지 상세: 목록 위에 뜨는 종이 한 장 -->
    <RouterView />
  </section>
</template>

<style scoped>
/* 홈의 히어로처럼 먹선이 상단바 바로 아래에 붙는다 */
.notices {
  margin-block: 0 64px;
}
h1 {
  margin: 0;
}
.body {
  display: grid;
}
/* 가장 새 공지: 큰 명조 제목, 본문 앞 두 줄, 읽기 버튼. 아래는 먹선으로 닫는다 */
.lead {
  display: grid;
  justify-items: start;
  gap: 10px;
  padding-bottom: 28px;
  border-bottom: 1px solid var(--color-rule);
  color: var(--color-text);
  text-decoration: none;
}
.lead strong {
  font-family: var(--font-display);
  font-size: var(--text-2xl);
  letter-spacing: -0.03em;
  line-height: 1.25;
  word-break: keep-all;
}
.excerpt {
  display: -webkit-box;
  max-width: 44em;
  overflow: hidden;
  color: var(--color-text-secondary);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.lead .btn {
  margin-top: 6px;
}
/* 링크 전체가 눌리는 자리라, 어디를 가리켜도 읽기 버튼이 먹으로 찬다 */
.lead:hover .btn {
  background: var(--color-text);
  color: var(--color-bg);
}
.lead:hover .arrow {
  transform: translate(1px, -1px);
}
/* 나머지 공지: 날짜, 명조 제목, 화살표. 줄 사이는 얇은 선 */
.list {
  margin: 14px 0 0;
  padding: 0;
  list-style: none;
}
.list li + li {
  border-top: 1px solid var(--color-border);
}
.list a {
  display: grid;
  grid-template-columns: 10ch minmax(0, 1fr) 16px;
  align-items: baseline;
  gap: 24px;
  padding: 14px 0;
  color: var(--color-text);
  text-decoration: none;
}
.list strong {
  font-family: var(--font-display);
  font-size: var(--text-lg);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.35;
  word-break: keep-all;
}
/* 화살표는 흐리다가 가리키면 먹색 */
.list svg {
  align-self: center;
  color: var(--color-text-muted);
  transition:
    transform 0.3s var(--ease-out),
    color 0.3s ease;
}
.list a:hover svg {
  color: var(--color-text);
}
.pager {
  margin-top: 28px;
}
/* 넓은 화면: 제목과 오른쪽 첫 글줄(새 공지 라벨)을 맞춘다 */
@media (min-width: 1101px) {
  .lede,
  .body {
    align-self: baseline;
  }
}
@media (max-width: 800px) {
  .list a {
    gap: 12px;
  }
}
</style>
