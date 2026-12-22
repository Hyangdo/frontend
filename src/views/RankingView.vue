<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { listCourses } from "@/api/courses";
import { toApiError } from "@/api/http";
import { listPlacePosts } from "@/api/placePosts";
import LoadState from "@/components/LoadState.vue";
import AreaTabs from "@/components/AreaTabs.vue";
import TabNav from "@/components/TabNav.vue";
import { readArea } from "@/constants/sido";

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
const tabItems = computed(() =>
  TABS.map((t) => ({
    key: t.tab,
    label: t.label,
    to: {
      path: route.path,
      query: { tab: t.tab, region: route.query.region, sido: route.query.sido },
    },
    active: t.tab === tab.value,
  })),
);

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
      sidoCode: readArea(q).sidoCode,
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

    <TabNav label="랭킹 선택" :items="tabItems" />
    <AreaTabs />

    <LoadState
      :loading="!rows"
      :error="error"
      loading-text="순위를 불러오는 중…"
      empty-text="아직 순위에 오른 글이 없습니다."
      :empty="rows?.length === 0"
      @retry="retry++"
    >
      <table v-if="rows?.length" class="card">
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
    </LoadState>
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
table {
  width: 100%;
  border-collapse: collapse;
  overflow-wrap: anywhere;
}
th,
td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--color-border);
  text-align: left;
  vertical-align: top;
}
tbody tr:last-child td {
  border-bottom: 0;
}
th {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  font-weight: 500;
  white-space: nowrap;
}
.rank {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 20px;
  color: var(--color-text-brand);
}
td a {
  color: inherit;
  font-weight: 700;
  text-decoration: none;
}
td a:hover {
  text-decoration: underline;
}
@media (max-width: 700px) {
  .desc {
    display: none;
  }
}
</style>
