<script setup lang="ts">
import axios from "axios";
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { toApiError } from "@/api/http";
import {
  createPlacePost,
  getPlacePost,
  updatePlacePost,
  type PlacePostInput,
} from "@/api/placePosts";
import { CATEGORY_LABELS, type Category } from "@/api/types";
import KakaoMap from "@/components/KakaoMap.vue";
import PlaceSearch from "@/components/PlaceSearch.vue";
import { SIDO, SIDO_CENTERS, type SidoCode } from "@/constants/sido";
import type { PlaceResult, Point } from "@/lib/kakaoMaps";
import { useAuthStore } from "@/stores/auth";
import { domestic } from "@/views/course/useItinerary";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const editId = computed(() =>
  typeof route.params.id === "string" ? Number(route.params.id) : null,
);

const sido = ref<SidoCode | "">("");
const category = ref<Category | "">("");
const title = ref("");
const content = ref("");
const placeName = ref("");
const point = ref<Point>();
const center = ref<Point>(SIDO_CENTERS["47"]);

const loading = ref(false);
const loadError = ref("");
const saving = ref(false);
const error = ref("");
const fieldErrors = ref<Record<string, string>>({});

const placeLabel = computed(() => (category.value === "SPECIALTY" ? "판매처" : "장소"));
const canSubmit = computed(
  () =>
    !saving.value &&
    sido.value !== "" &&
    category.value !== "" &&
    title.value.trim() !== "" &&
    content.value.trim() !== "" &&
    placeName.value.trim() !== "" &&
    point.value !== undefined,
);

function onSidoChange() {
  if (sido.value) center.value = { ...SIDO_CENTERS[sido.value] };
}

function select(next: Point) {
  if (!domestic(next)) return;
  point.value = { lat: next.lat, lng: next.lng };
  delete fieldErrors.value.lat;
  delete fieldErrors.value.lng;
}

/** 검색에서 고른 장소로 위치를 정한다. 장소 이름은 비어 있을 때만 채운다. */
function pickPlace(place: PlaceResult) {
  select(place);
  center.value = { lat: place.lat, lng: place.lng };
  if (!placeName.value.trim()) placeName.value = place.name.slice(0, 50);
}

// 수정 화면은 기존 값을 채운다. 작성자가 아니면 상세로 돌려보낸다.
watch(
  editId,
  async (id, _, cleanup) => {
    if (id === null) return;
    const controller = new AbortController();
    cleanup(() => controller.abort());
    loading.value = true;
    loadError.value = "";
    try {
      const post = await getPlacePost(id, controller.signal);
      if (controller.signal.aborted) return;
      if (post.author.memberId !== auth.member?.memberId) {
        await router.replace({ name: "place-post-detail", params: { id } });
        return;
      }
      sido.value = post.sidoCode;
      category.value = post.category;
      title.value = post.title;
      content.value = post.content;
      placeName.value = post.placeName;
      point.value = { lat: post.lat, lng: post.lng };
      center.value = { ...point.value };
    } catch (e) {
      if (controller.signal.aborted) return;
      loadError.value =
        axios.isAxiosError(e) && e.response?.status === 404
          ? "찾을 수 없는 글입니다."
          : (toApiError(e)?.message ?? "글을 불러오지 못했습니다.");
    } finally {
      if (!controller.signal.aborted) loading.value = false;
    }
  },
  { immediate: true },
);

async function submit() {
  if (!canSubmit.value || !sido.value || !category.value || !point.value) return;
  const body: PlacePostInput = {
    sidoCode: sido.value,
    category: category.value,
    title: title.value.trim(),
    content: content.value.trim(),
    placeName: placeName.value.trim(),
    ...point.value,
  };
  saving.value = true;
  error.value = "";
  fieldErrors.value = {};
  try {
    const id =
      editId.value === null
        ? await createPlacePost(body)
        : (await updatePlacePost(editId.value, body)).postId;
    await router.push({ name: "place-post-detail", params: { id } });
  } catch (e) {
    const apiError = toApiError(e);
    if (apiError?.fieldErrors?.length) {
      fieldErrors.value = Object.fromEntries(apiError.fieldErrors.map((f) => [f.field, f.reason]));
    } else {
      error.value = apiError?.message ?? "저장하지 못했습니다. 잠시 후 다시 시도해 주세요.";
    }
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <section class="wrap place-form">
    <h1>{{ editId === null ? "장소 추천 글 쓰기" : "장소 추천 글 수정" }}</h1>

    <p v-if="loading" role="status">글을 불러오는 중…</p>
    <p v-else-if="loadError" role="alert">{{ loadError }}</p>

    <form v-else class="card form" @submit.prevent="submit">
      <div class="pair">
        <label>
          시·도
          <select v-model="sido" name="sidoCode" required @change="onSidoChange">
            <option value="" disabled>시·도 선택</option>
            <option v-for="(name, code) in SIDO" :key="code" :value="code">{{ name }}</option>
          </select>
        </label>
        <label>
          분류
          <select v-model="category" name="category" required>
            <option value="" disabled>분류 선택</option>
            <option v-for="(name, code) in CATEGORY_LABELS" :key="code" :value="code">
              {{ name }}
            </option>
          </select>
        </label>
      </div>
      <p v-if="fieldErrors.sidoCode" class="error">{{ fieldErrors.sidoCode }}</p>
      <p v-if="fieldErrors.category" class="error">{{ fieldErrors.category }}</p>

      <label>
        제목
        <input v-model="title" name="title" maxlength="100" required />
      </label>
      <p v-if="fieldErrors.title" class="error">{{ fieldErrors.title }}</p>

      <label>
        소개 내용
        <textarea v-model="content" name="content" rows="8" required></textarea>
      </label>
      <p v-if="fieldErrors.content" class="error">{{ fieldErrors.content }}</p>

      <label>
        {{ placeLabel }} 이름
        <input v-model="placeName" name="placeName" required />
      </label>
      <p v-if="fieldErrors.placeName" class="error">{{ fieldErrors.placeName }}</p>

      <PlaceSearch @pick="pickPlace" />
      <p class="muted">
        검색하거나 지도를 눌러 {{ placeLabel }} 위치를 정해 주세요.
        <template v-if="point"
          >(위도 {{ point.lat.toFixed(5) }}, 경도 {{ point.lng.toFixed(5) }})</template
        >
      </p>
      <KakaoMap :center="center" :points="[]" :selection="point" @select="select" />
      <p v-if="fieldErrors.lat || fieldErrors.lng" class="error">
        {{ fieldErrors.lat || fieldErrors.lng }}
      </p>

      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <div class="row end">
        <button type="button" @click="router.back()">취소</button>
        <button type="submit" class="pri" :disabled="!canSubmit">
          {{ editId === null ? "등록" : "저장" }}
        </button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.place-form {
  max-width: 880px;
  padding-block: 32px 64px;
}
.form {
  display: grid;
  gap: 12px;
}
.pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
label {
  display: grid;
  gap: 4px;
  font-weight: 500;
}
textarea {
  resize: vertical;
}
p {
  margin: 0;
}
.error,
[role="alert"] {
  color: var(--acc);
  font-size: 14px;
}
.end {
  justify-content: flex-end;
}
</style>
