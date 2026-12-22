<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { listCourses } from "@/api/courses";
import { toApiError } from "@/api/http";
import { listPlacePosts } from "@/api/placePosts";
import SidoTabs from "@/components/SidoTabs.vue";
import { SIDO, type SidoCode } from "@/constants/sido";

/** 표 한 행. 길과 장소 추천 글을 같은 모양으로 맞춘다. */
interface Row {
  key: number;
  to: { name: string; params: { id: number } };
  title: string;
  description: string;
  score: number;
  author: string;
}

const TABS = [
  { tab: "course", label: "인기 길" },
  { tab: "place", label: "인기 장소" },
] as const;
const SIZE = 20;

const route = useRoute();
const tab = computed(() => (route.query.tab === "place" ? "place" : "course"));

const rows = ref<Row[]>();
const error = ref("");
const retry = ref(0);

watch(
  [() => route.query, retry],
  async ([q], _, cleanup) => {
    rows.value = undefined;
    error.value = "";
    const params = {
      sort: "score" as const,
      size: SIZE,
      sidoCode: typeof q.sido === "string" && q.sido in SIDO ? (q.sido as SidoCode) : undefined,
    };
    const controller = new AbortController();
    cleanup(() => controller.abort());
    const signal = controller.signal;
    try {
      let next: Row[];
      if (tab.value === "course") {
        const { items } = await listCourses(params, signal);
        next = items.map((c) => ({
          key: c.courseId,
          to: { name: "course-detail", params: { id: c.courseId } },
          title: c.title,
          description: [...c.items]
            .sort((a, b) => a.dayNo - b.dayNo || a.visitOrder - b.visitOrder)
            .map((p) => p.placeName)
            .join(" → "),
          score: c.score,
          author: c.author.nickname,
        }));
      } else {
        const { items } = await listPlacePosts(params, signal);
        next = items.map((p) => ({
          key: p.postId,
          to: { name: "place-post-detail", params: { id: p.postId } },
          title: `${p.placeName}: ${p.title}`,
          description: p.summary,
          score: p.score,
          author: p.author.nickname,
        }));
      }
      if (!signal.aborted) rows.value = next;
    } catch (e) {
      if (!signal.aborted) error.value = toApiError(e)?.message ?? "순위를 불러오지 못했습니다.";
    }
  },
  { immediate: true },
);
</script>

<template>
  <section class="wrap ranking">
    <h1>랭킹</h1>

    <nav class="row tabs" aria-label="랭킹 선택">
      <RouterLink
        v-for="t in TABS"
        :key="t.tab"
        :to="{ path: route.path, query: { tab: t.tab, sido: route.query.sido } }"
        :aria-current="t.tab === tab ? 'page' : undefined"
        >{{ t.label }}</RouterLink
      >
    </nav>

    <SidoTabs />

    <div v-if="error">
      <p role="alert">{{ error }}</p>
      <button type="button" @click="retry++">다시 시도</button>
    </div>
    <p v-else-if="!rows" role="status">순위를 불러오는 중…</p>
    <p v-else-if="rows.length === 0" class="muted">아직 순위에 오른 글이 없습니다.</p>
    <table v-else class="card">
      <thead>
        <tr>
          <th scope="col">순위</th>
          <th scope="col">제목</th>
          <th scope="col" class="desc">간단한 설명</th>
          <th scope="col">점수</th>
          <th scope="col">작성자</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, index) in rows" :key="row.key">
          <td class="rank">{{ index + 1 }}</td>
          <td>
            <RouterLink :to="row.to">{{ row.title }}</RouterLink>
          </td>
          <td class="desc muted">{{ row.description }}</td>
          <td>{{ row.score }}</td>
          <td>{{ row.author }}</td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<style scoped>
.ranking {
  display: grid;
  gap: 16px;
  padding-block: 32px 64px;
}
h1 {
  margin: 0;
}
.tabs a {
  padding: 8px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--card);
  color: var(--ink);
  font-weight: 700;
  text-decoration: none;
}
.tabs a[aria-current] {
  background: var(--indbg);
  border-color: var(--indbg);
  color: white;
}
table {
  width: 100%;
  border-collapse: collapse;
  overflow-wrap: anywhere;
}
th,
td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--line);
  text-align: left;
  vertical-align: top;
}
tbody tr:last-child td {
  border-bottom: 0;
}
th {
  color: var(--mute);
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
}
.rank {
  font-family: var(--font-title);
  font-size: 20px;
  color: var(--ind);
}
td a {
  color: inherit;
  font-weight: 700;
  text-decoration: none;
}
td a:hover {
  text-decoration: underline;
}
[role="alert"] {
  color: var(--acc);
}
@media (max-width: 700px) {
  .desc {
    display: none;
  }
}
</style>
