<script setup lang="ts">
import { ref } from "vue";
import { recommendCourse, type AiCourseResponse } from "@/api/ai";
import { toApiError } from "@/api/http";
import { SIDO, type SidoCode } from "@/constants/sido";

// 길 만들기의 ‘AI 추천 받기’ 입력 창. 시·도와 일차 수는 길 만들기에서 고른 값을 쓴다.
const props = defineProps<{
  sidoCode?: SidoCode;
  days: number;
  /** 지금 길에 담긴 장소. 다시 추천받을 때 함께 보낸다. */
  places: { dayNo: number; placeName: string }[];
}>();
const emit = defineEmits<{ apply: [result: AiCourseResponse] }>();

const FALLBACK: Record<string, string> = {
  AI_UNAVAILABLE: "AI에 연결할 수 없습니다. 잠시 후 다시 시도하거나 직접 길을 만들어 주세요.",
  AI_NO_CANDIDATES: "이 시·도에는 아직 장소 추천 글이 없어 AI가 고를 장소가 없습니다.",
  AI_BAD_RESPONSE: "AI 응답에서 쓸 수 있는 장소를 찾지 못했습니다. 조건을 바꿔 다시 시도해 주세요.",
};

const prompt = ref("");
const loading = ref(false);
const error = ref("");
const promptError = ref("");
const comment = ref("");

async function request() {
  if (!props.sidoCode) {
    error.value = "시·도를 먼저 골라 주세요.";
    return;
  }
  if (!prompt.value.trim()) {
    promptError.value = "여행 조건을 입력해 주세요.";
    return;
  }
  loading.value = true;
  error.value = "";
  promptError.value = "";
  try {
    // 한 번 추천받은 뒤에는 지금 길을 함께 보내 고쳐 달라고 한다.
    const refining = comment.value !== "" && props.places.length > 0;
    const result = await recommendCourse({
      sidoCode: props.sidoCode,
      days: props.days,
      prompt: prompt.value.trim(),
      ...(refining && { previousItems: props.places }),
    });
    if (
      !refining &&
      props.places.length > 0 &&
      !window.confirm("추천 결과로 장소 목록을 바꿀까요? 지금 담은 장소는 사라집니다.")
    )
      return;
    comment.value = result.comment;
    prompt.value = "";
    emit("apply", result);
  } catch (e) {
    const apiError = toApiError(e);
    const field = apiError?.fieldErrors?.find((f) => f.field === "prompt");
    if (field) promptError.value = field.reason;
    else
      error.value =
        (apiError && (FALLBACK[apiError.code] ?? apiError.message)) ??
        "AI 추천을 받지 못했습니다. 잠시 후 다시 시도해 주세요.";
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="card ai">
    <p class="muted">
      {{ sidoCode ? SIDO[sidoCode] : "시·도 미선택" }} · {{ days }}일 일정으로 그 시·도의 장소 추천
      글 안에서 골라 드려요.
    </p>
    <label>
      여행 조건
      <textarea
        v-model="prompt"
        name="prompt"
        rows="3"
        maxlength="500"
        :placeholder="
          comment
            ? '예) 더 여유롭게, 맛집 위주로 바꿔 줘'
            : '예) 부모님과 많이 걷지 않는 길로 추천해 줘'
        "
        :disabled="loading"
      ></textarea>
    </label>
    <small v-if="promptError" role="alert">{{ promptError }}</small>
    <p v-if="error" role="alert">{{ error }}</p>
    <div class="row">
      <span v-if="loading" class="muted" role="status">추천을 만들고 있어요…</span>
      <button type="button" class="pri" :disabled="loading" @click="request">
        {{ comment ? "다시 추천" : "추천 받기" }}
      </button>
    </div>
    <div v-if="comment" class="comment">
      <strong>추천 이유</strong>
      <p>{{ comment }}</p>
    </div>
  </div>
</template>

<style scoped>
.ai {
  display: grid;
  gap: 10px;
  margin-bottom: 18px;
}
.ai p {
  margin: 0;
}
label {
  display: grid;
  gap: 4px;
  font-weight: 500;
}
.row {
  justify-content: flex-end;
}
.comment p {
  margin-top: 4px;
  white-space: pre-wrap;
}
[role="alert"] {
  color: var(--acc);
}
</style>
