<script setup lang="ts">
import { ref, watch } from "vue";
import { http } from "@/api/http";
import { CATEGORY_LABELS, type Category, type Page } from "@/api/types";
import type { DraftPlace } from "@/stores/courseDraft";

interface Place extends DraftPlace {
  placeId: number;
  address: string | null;
  imageUrl: string | null;
}
interface Post extends Omit<DraftPlace, "name"> {
  postId: number;
  placeName: string;
  title: string;
}
const props = defineProps<{ regionCode: string | null; full: boolean }>();
const emit = defineEmits<{ add: [place: DraftPlace] }>();
const posts = ref(false),
  category = ref<Category | "">(""),
  keyword = ref(""),
  query = ref("");
const page = ref(1),
  total = ref(0),
  places = ref<Place[]>([]),
  busy = ref(false),
  failed = ref(false);
const size = 5;
function search() {
  query.value = keyword.value.trim();
  page.value = 1;
}
watch(
  [() => props.regionCode, posts, category],
  () => {
    page.value = 1;
    keyword.value = query.value = "";
  },
  { flush: "sync" },
);
watch(
  [() => props.regionCode, posts, category, query, page],
  async (_, __, cleanup) => {
    // 지역이나 검색어를 바꾼 후 늦게 도착한 결과는 버린다.
    const controller = new AbortController();
    const signal = controller.signal;
    cleanup(() => controller.abort());
    places.value = [];
    total.value = 0;
    failed.value = false;
    busy.value = false;
    if (!props.regionCode) return;
    busy.value = true;
    const params = {
      regionCode: props.regionCode,
      category: category.value || undefined,
      page: page.value,
      size,
    };
    try {
      if (posts.value) {
        const { data } = await http.get<Page<Post>>("/brag-posts", {
          params: { ...params, sort: "latest", hasPlace: true },
          signal,
        });
        if (signal.aborted) return;
        places.value = data.items.map((p) => ({
          placeId: p.postId,
          name: p.placeName,
          address: p.title,
          category: p.category,
          lat: p.lat,
          lng: p.lng,
          imageUrl: null,
        }));
        total.value = data.totalCount;
      } else {
        const { data } = await http.get<Page<Place>>("/public-places", {
          params: { ...params, keyword: query.value || undefined },
          signal,
        });
        if (signal.aborted) return;
        places.value = data.items;
        total.value = data.totalCount;
      }
    } catch {
      if (!signal.aborted) failed.value = true;
    } finally {
      if (!signal.aborted) busy.value = false;
    }
  },
  { immediate: true },
);
</script>
<template>
  <section class="card">
    <h2>장소 찾기</h2>
    <div class="row">
      <button :aria-pressed="!posts" @click="posts = false">공공 장소</button
      ><button :aria-pressed="posts" @click="posts = true">자랑 글</button>
    </div>
    <select v-model="category" aria-label="카테고리">
      <option value="">전체 카테고리</option>
      <option v-for="(label, key) in CATEGORY_LABELS" :key="key" :value="key">{{ label }}</option>
    </select>
    <form v-if="!posts" class="row" @submit.prevent="search">
      <input
        v-model="keyword"
        type="search"
        aria-label="장소 이름"
        placeholder="장소 이름"
      /><button>검색</button>
    </form>
    <p v-if="!regionCode">먼저 시·군·구를 선택하세요.</p>
    <p v-else-if="busy" role="status">찾는 중…</p>
    <p v-else-if="failed" role="alert">
      {{ posts ? "자랑 글" : "공공 장소" }} 목록을 불러오지 못했습니다.
    </p>
    <p v-else-if="!places.length">검색 결과가 없습니다.</p>
    <div v-for="p in places" :key="p.placeId" class="row result">
      <img v-if="p.imageUrl" :src="p.imageUrl" alt="" loading="lazy" width="46" height="46" />
      <div>
        <strong>{{ p.name }}</strong
        ><small>{{ CATEGORY_LABELS[p.category] }} · {{ p.address }}</small>
      </div>
      <button :disabled="full" @click="emit('add', p)">담기</button>
    </div>
    <div v-if="total > size" class="row pages">
      <button :disabled="page === 1" @click="page--">이전</button>{{ page }} /
      {{ Math.ceil(total / size)
      }}<button :disabled="page * size >= total" @click="page++">다음</button>
    </div>
  </section>
</template>
<style scoped>
.row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-block: 10px;
}
button {
  flex: none;
  padding-inline: 12px;
}
button[aria-pressed] {
  flex: 1;
}
button[aria-pressed="true"] {
  background: var(--indbg);
  color: white;
}
.result {
  border-top: 1px solid var(--line);
  padding-top: 12px;
  overflow-wrap: anywhere;
}
.result div {
  flex: 1;
}
small {
  display: block;
  color: var(--mute);
}
img {
  object-fit: cover;
  border-radius: 8px;
}
.pages {
  justify-content: space-between;
}
</style>
