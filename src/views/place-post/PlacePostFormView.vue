<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { draftPlacePost } from "@/api/ai";
import { fieldErrorMap, toApiError } from "@/api/http";
import { useResource } from "@/composables/useResource";
import {
  createPlacePost,
  getPlacePost,
  updatePlacePost,
  type PlacePostInput,
} from "@/api/placePosts";
import { CATEGORY_LABELS, type Category } from "@/api/types";
import BaseMap from "@/components/BaseMap.vue";
import PlaceSearch from "@/components/PlaceSearch.vue";
import { SIDO, SIDO_CENTERS, SIDO_ORDER, type SidoCode } from "@/constants/sido";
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

// AI 초안: 분류, 장소 이름, 특징 몇 마디로 제목과 소개 내용을 채운다.
const hint = ref("");
const drafting = ref(false);
const draftError = ref("");
const drafted = ref(false);
const canDraft = computed(
  () =>
    !drafting.value &&
    category.value !== "" &&
    placeName.value.trim() !== "" &&
    hint.value.trim() !== "",
);

async function draft() {
  if (!canDraft.value || !category.value) return;
  drafting.value = true;
  draftError.value = "";
  try {
    const result = await draftPlacePost({
      category: category.value,
      placeName: placeName.value.trim(),
      hint: hint.value.trim(),
    });
    const written = title.value.trim() !== "" || content.value.trim() !== "";
    if (
      written &&
      !window.confirm("AI 초안으로 제목과 소개 내용을 바꿀까요? 지금 쓴 내용은 사라집니다.")
    )
      return;
    title.value = result.title;
    content.value = result.content;
    drafted.value = true;
  } catch (e) {
    draftError.value =
      toApiError(e)?.message ??
      "AI 초안을 받지 못했습니다. 잠시 후 다시 시도하거나 직접 써 주세요.";
  } finally {
    drafting.value = false;
  }
}

/** 검색에서 고른 장소로 위치를 정한다. 장소 이름은 비어 있을 때만 채운다. */
function pickPlace(place: PlaceResult) {
  select(place);
  center.value = { lat: place.lat, lng: place.lng };
  if (!placeName.value.trim()) placeName.value = place.name.slice(0, 50);
}

// 수정 화면은 기존 값을 채운다. 작성자가 아니면 상세로 돌려보낸다.
const {
  loading,
  error: loadFailed,
  notFound,
} = useResource(() => route.params.id, getPlacePost, {
  fallback: "글을 불러오지 못했습니다.",
  onLoaded: async (post) => {
    if (post.author.memberId !== auth.member?.memberId) {
      await router.replace({ name: "place-post-detail", params: { id: post.postId } });
      return;
    }
    sido.value = post.sidoCode;
    category.value = post.category;
    title.value = post.title;
    content.value = post.content;
    placeName.value = post.placeName;
    point.value = { lat: post.lat, lng: post.lng };
    center.value = { ...point.value };
  },
});
const loadError = computed(() => (notFound.value ? "찾을 수 없는 글입니다." : loadFailed.value));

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
    const fields = fieldErrorMap(apiError);
    if (fields) {
      fieldErrors.value = fields;
    } else {
      error.value = apiError?.message ?? "저장하지 못했습니다. 잠시 후 다시 시도해 주세요.";
    }
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <!-- 읽는 화면(장소 추천 글 상세)과 같은 짜임. 왼쪽 칸에 분류·이름·제목·소개, 오른쪽 두 칸에 위치를 정하는 지도 -->
  <div class="place-form">
    <div v-if="loading || loadError" class="state">
      <p v-if="loading" role="status">글을 불러오는 중…</p>
      <p v-else role="alert">{{ loadError }}</p>
    </div>

    <form v-else class="section" @submit.prevent="submit">
      <div class="lede">
        <div class="crumbs">
          <button type="button" class="back" @click="router.back()">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m14 6-6 6 6 6" />
            </svg>
            <span class="sr-only">뒤로</span>
          </button>
          <RouterLink class="label" :to="{ name: 'board', query: { tab: 'place' } }"
            >장소 추천</RouterLink
          >
          <h1 class="label">· {{ editId === null ? "글쓰기" : "글 수정" }}</h1>
        </div>

        <!-- 무엇을, 어디에서: 분류와 시·도 -->
        <div class="picks">
          <select v-model="category" class="pick" name="category" aria-label="분류" required>
            <option value="" disabled>분류 선택</option>
            <option v-for="(name, code) in CATEGORY_LABELS" :key="code" :value="code">
              {{ name }}
            </option>
          </select>
          <select
            v-model="sido"
            class="pick"
            name="sidoCode"
            aria-label="시·도"
            required
            @change="onSidoChange"
          >
            <option value="" disabled>시·도 선택</option>
            <option v-for="code in SIDO_ORDER" :key="code" :value="code">{{ SIDO[code] }}</option>
          </select>
        </div>
        <p v-if="fieldErrors.sidoCode" class="error">{{ fieldErrors.sidoCode }}</p>
        <p v-if="fieldErrors.category" class="error">{{ fieldErrors.category }}</p>

        <label class="field">
          <span class="label">{{ placeLabel }} 이름</span>
          <input
            v-model="placeName"
            class="pen mid"
            name="placeName"
            :placeholder="`${placeLabel} 이름`"
            required
          />
        </label>
        <p v-if="fieldErrors.placeName" class="error">{{ fieldErrors.placeName }}</p>
      </div>

      <!-- 위치 정하기: 검색하거나 지도를 누른다. 넓은 화면에서는 글을 쓰는 동안 따라 붙는다 -->
      <div class="stage">
        <PlaceSearch @pick="pickPlace" />
        <div class="map">
          <BaseMap :center="center" :points="[]" :selection="point" @select="select" />
        </div>
        <p class="label hint">
          검색하거나 지도를 눌러 {{ placeLabel }} 위치를 정해 주세요<template v-if="point">
            · 위도 {{ point.lat.toFixed(5) }}, 경도 {{ point.lng.toFixed(5) }}</template
          >
        </p>
        <p v-if="fieldErrors.lat || fieldErrors.lng" class="error">
          {{ fieldErrors.lat || fieldErrors.lng }}
        </p>
      </div>

      <div class="text">
        <!-- AI 초안: 특징 몇 마디로 제목과 소개를 채운다 -->
        <div class="ai-draft">
          <label class="field">
            <span class="label">AI 초안 받기 · 선택</span>
            <input
              v-model="hint"
              class="pen"
              name="hint"
              maxlength="200"
              :placeholder="`${placeLabel}의 특징 몇 마디. 예) 역에서 3분, 아침 일찍 열고 양이 많다`"
              :disabled="drafting"
              @keydown.enter.prevent="!$event.isComposing && draft()"
            />
          </label>
          <div class="row">
            <span class="muted">
              {{
                drafting
                  ? "초안을 쓰고 있어요…"
                  : drafted
                    ? "초안을 채웠습니다. 사실과 다른 내용이 없는지 확인하고 고쳐 주세요."
                    : "분류와 이름, 특징으로 제목과 소개 내용을 채워 드려요."
              }}
            </span>
            <button type="button" :disabled="!canDraft" @click="draft">AI로 초안 쓰기</button>
          </div>
          <p v-if="draftError" class="error" role="alert">{{ draftError }}</p>
        </div>

        <input
          v-model="title"
          class="pen big"
          name="title"
          maxlength="100"
          aria-label="제목"
          placeholder="제목"
          required
        />
        <p v-if="fieldErrors.title" class="error">{{ fieldErrors.title }}</p>

        <textarea
          v-model="content"
          class="pen"
          name="content"
          rows="8"
          aria-label="소개 내용"
          placeholder="소개 내용. 언제 가면 좋은지, 무엇이 좋았는지 적어 주세요."
          required
        ></textarea>
        <p v-if="fieldErrors.content" class="error">{{ fieldErrors.content }}</p>

        <p v-if="error" class="error" role="alert">{{ error }}</p>

        <div class="row end">
          <button type="button" class="quiet" @click="router.back()">취소</button>
          <button type="submit" class="main" :disabled="!canSubmit">
            {{ editId === null ? "등록" : "저장" }}
          </button>
        </div>
      </div>
    </form>
  </div>
</template>

<style scoped>
.place-form {
  padding-bottom: 64px;
}
.state {
  margin: 0 16px;
  padding-top: 12px;
  border-top: 1px solid var(--color-rule);
}
/* 화면 이름은 첫 줄의 라벨로 적는다 */
h1,
p {
  margin: 0;
}
.lede {
  gap: 14px;
}
.lede > * {
  width: 100%;
}
.picks {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.field {
  display: grid;
  gap: 2px;
}
.field > .label {
  color: var(--color-text-muted);
}

/* 지도 */
.stage {
  display: grid;
  gap: 10px;
  --map-height: clamp(300px, 50vh, 620px);
}
.map {
  position: relative;
}
/* 다른 지도처럼 빛바랜 색에 종이 결 */
.map :deep(canvas) {
  filter: sepia(0.16) saturate(0.88) contrast(0.96);
}
.map::after {
  position: absolute;
  inset: 0;
  background: var(--grain);
  content: "";
  pointer-events: none;
}
.hint {
  color: var(--color-text-muted);
  white-space: normal;
}

/* 제목과 소개 */
.text {
  display: grid;
  gap: 14px;
}
/* AI 초안: 위아래 얇은 선 사이에 */
.ai-draft {
  display: grid;
  gap: 10px;
  padding: 14px 0;
  border-block: 1px solid var(--color-border);
}
.ai-draft .row {
  justify-content: space-between;
}
.ai-draft .muted {
  flex: 1;
  min-width: 12em;
}
.end {
  justify-content: flex-end;
  margin-top: 6px;
}

/* 넓은 화면: 왼쪽 칸에 글, 오른쪽 두 칸에 지도. 지도는 글을 쓰는 동안 상단바 아래에 붙는다 */
@media (min-width: 1101px) {
  form {
    grid-template-rows: auto 1fr;
  }
  form > .text {
    grid-row: 2;
    grid-column: 1;
  }
  form > .stage {
    position: sticky;
    top: calc(var(--header-height) + 12px);
    grid-row: 1 / span 2;
    grid-column: 2 / 4;
    --map-height: calc(100vh - var(--header-height) - 150px);
  }
}
</style>
