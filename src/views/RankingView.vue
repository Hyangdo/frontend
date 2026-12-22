<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { listCourses } from "@/api/courses";
import { toApiError } from "@/api/http";
import { listPlacePosts } from "@/api/placePosts";
import LoadState from "@/components/LoadState.vue";
import AreaTabs from "@/components/AreaTabs.vue";
import ArrowIcon from "@/components/ArrowIcon.vue";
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
/** 탭이나 지역을 바꾼 뒤 새 순위를 불러오는 중. 그동안 이전 순위를 흐리게 남겨 화면 높이가 출렁이지 않게 한다. */
const loading = ref(false);
const retry = ref(0);

watch(
  [() => route.query, retry],
  async ([q], _, cleanup) => {
    loading.value = true;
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
    } finally {
      if (!signal.aborted) loading.value = false;
    }
  },
  { immediate: true },
);
</script>

<template>
  <!-- 홈의 구역과 같은 짜임. 먹선 아래 왼쪽에 제목과 무엇의 순위인지, 오른쪽에 지역과 순위 -->
  <section class="section ranking">
    <header class="lede">
      <h1>랭킹</h1>
      <p>여행자들이 가장 많이 찾은 길과 장소를 20위까지</p>
      <!-- 길이냐 장소냐: 붙은 먹선 버튼 둘. 고른 쪽을 먹으로 채운다 -->
      <nav class="kinds" aria-label="랭킹 선택">
        <RouterLink
          v-for="item in tabItems"
          :key="item.key"
          class="btn"
          :to="item.to"
          :aria-current="item.active ? 'page' : undefined"
          >{{ item.label }}</RouterLink
        >
      </nav>
    </header>

    <AreaTabs class="areas" />

    <LoadState
      :loading="!rows"
      :error="error"
      loading-text="순위를 불러오는 중…"
      empty-text="아직 순위에 오른 글이 없습니다."
      :empty="rows?.length === 0"
      @retry="retry++"
    >
      <!-- 카드 없이 얇은 선으로 나눈 표. 행 어디를 눌러도 상세로 간다 -->
      <table v-if="rows?.length" :aria-busy="loading">
        <thead>
          <tr class="label">
            <th scope="col" class="rank">순위</th>
            <th scope="col" class="title">제목</th>
            <th scope="col" class="desc">간단한 설명</th>
            <th scope="col" class="score">점수</th>
            <th scope="col" class="author">작성자</th>
            <td class="go"></td>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, index) in rows" :key="row.key">
            <td class="label">{{ String(index + 1).padStart(2, "0") }}</td>
            <td class="title">
              <RouterLink :to="row.to">{{ row.title }}</RouterLink>
            </td>
            <td class="desc">{{ row.description }}</td>
            <td class="label score">{{ row.score }}</td>
            <td class="label author">{{ row.author }}</td>
            <td class="go"><ArrowIcon /></td>
          </tr>
        </tbody>
      </table>
    </LoadState>
  </section>
</template>

<style scoped>
/* 글줄 맞춤
   - 넓은 화면은 제목과 지역 탭의 글줄을 맞춘다.
   - 표의 행은 모두 같은 높이. 설명은 한 줄로 자르고, 작은 글자와 화살표는 제목의 첫 글줄에 맞춘다. */
/* 홈의 히어로처럼 먹선이 상단바 바로 아래에 붙는다 */
.ranking {
  margin-block: 0 64px;
}
h1 {
  margin: 0;
}
.kinds {
  display: flex;
  margin-top: 10px;
}
.kinds .btn + .btn {
  margin-left: -1px;
}
.kinds [aria-current] {
  background: var(--color-text);
  color: var(--color-bg);
}
/* 시·도 줄이 없는 권역에서도 그 자리를 비워 두어, 권역을 바꿀 때 아래 표가 오르내리지 않게 한다 */
.areas {
  grid-template-rows: auto 28px;
}
table {
  width: 100%;
  border-collapse: collapse;
  /* 칸 너비를 머리 행에서 정해, 긴 설명이 다른 칸을 밀지 않게 한다 */
  table-layout: fixed;
  transition: opacity 0.3s ease;
}
table[aria-busy="true"] {
  opacity: 0.45;
}
th,
td {
  padding: 14px 24px 14px 0;
  overflow: hidden;
  text-align: left;
  text-overflow: ellipsis;
  vertical-align: baseline;
  white-space: nowrap;
}
:is(th, td):last-child {
  padding-right: 0;
}
/* 머리 행: 고정폭 라벨. 고정폭의 넓은 띄어쓰기는 좁힌다 */
thead :is(th, td) {
  padding-block: 0 12px;
  font: inherit;
  word-spacing: -0.3em;
}
tbody td {
  border-top: 1px solid var(--color-border);
}
tbody tr {
  position: relative;
}
/* 칸 너비. 순위·점수·작성자·화살표는 내용만큼, 제목과 설명이 나머지를 나눈다 */
.rank {
  width: calc(2.5em + 24px);
}
.title {
  width: 40%;
}
.score {
  width: calc(5ch + 24px);
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.author {
  width: calc(8em + 24px);
}
.go {
  width: 16px;
}
/* 제목은 자르지 않는다. 길면 낱말 단위로 줄을 바꾼다 */
td.title {
  white-space: normal;
  word-break: keep-all;
  overflow-wrap: anywhere;
}
.title a {
  color: var(--color-text);
  font-family: var(--font-display);
  font-size: var(--text-lg);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.35;
  text-decoration: none;
}
/* 링크를 행 전체로 넓힌다 */
.title a::after {
  position: absolute;
  inset: 0;
  content: "";
}
tbody .desc {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}
/* 화살표는 흐리다가 가리키면 먹색. 제목 첫 줄의 가운데 높이에 둔다 */
tbody .go {
  overflow: visible;
  color: var(--color-text-muted);
  transition: color 0.3s ease;
}
.go svg {
  vertical-align: -2px;
}
tr:hover .go {
  color: var(--color-text);
}
tr:hover .arrow {
  transform: translate(1px, -1px);
}
@media (min-width: 1101px) {
  .ranking {
    row-gap: 12px;
  }
  /* 머리가 지역 줄과 표 옆에 걸쳐 놓이고, 제목과 지역 탭의 글줄을 맞춘다 */
  .lede {
    grid-row: 1 / span 2;
  }
  .lede,
  .areas {
    align-self: baseline;
  }
}
@media (max-width: 800px) {
  .title {
    width: auto;
  }
  th,
  td {
    padding-right: 12px;
  }
  .rank {
    width: calc(2.5em + 12px);
  }
  .score {
    width: calc(5ch + 12px);
  }
  .desc,
  .author {
    display: none;
  }
}
</style>
