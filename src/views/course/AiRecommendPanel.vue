<script setup lang="ts">
import { ref, watch } from "vue";
import { recommendCourse, type AiCourseResponse } from "@/api/ai";
import { toApiError } from "@/api/http";
import { useSpeechInput } from "@/composables/useSpeechInput";
import { SIDO, type SidoCode } from "@/constants/sido";

// 길 만들기의 ‘AI 추천 받기’ 입력 창. 시·도는 길 만들기에서 고른 값을 쓰고, 일차 수는 여기서 고른다.
const props = defineProps<{
  sidoCode?: SidoCode;
  days: number;
  /** 지금 길에 담긴 장소. 다시 추천받을 때 함께 보낸다. */
  places: { dayNo: number; placeName: string }[];
  /** 추천받은 뒤 장소를 직접 고쳤다. 다시 추천받으면 고친 내용이 바뀐다. */
  edited?: boolean;
}>();
const emit = defineEmits<{ apply: [result: AiCourseResponse] }>();

const FALLBACK: Record<string, string> = {
  AI_UNAVAILABLE: "AI에 연결할 수 없습니다. 잠시 후 다시 시도하거나 직접 길을 만들어 주세요.",
  AI_NO_CANDIDATES: "이 시·도에는 아직 장소 추천 글이 없어 AI가 고를 장소가 없습니다.",
  AI_BAD_RESPONSE: "AI 응답에서 쓸 수 있는 장소를 찾지 못했습니다. 조건을 바꿔 다시 시도해 주세요.",
};

const MAX_PROMPT = 500;
/** 자주 쓰는 여행 조건. 누르면 조건 글 끝에 덧붙인다. */
const QUICK = [
  "부모님과",
  "아이와",
  "혼자",
  "뚜벅이",
  "맛집 위주",
  "여유롭게",
  "사진 찍기 좋은 곳",
];

const prompt = ref("");
function addQuick(text: string) {
  if (prompt.value.includes(text)) return;
  const joined = prompt.value.trim() ? `${prompt.value.trim()}, ${text}` : text;
  if (joined.length <= MAX_PROMPT) prompt.value = joined;
  promptError.value = "";
}

// 말로 입력: 말하기 전에 적어 둔 글 뒤에 들은 문장을 이어 붙인다.
let spokenAfter = "";
const speech = useSpeechInput((text) => {
  prompt.value = [spokenAfter, text].filter(Boolean).join(" ").slice(0, MAX_PROMPT);
  promptError.value = "";
});
function toggleSpeech() {
  if (!speech.listening.value) spokenAfter = prompt.value.trim();
  speech.toggle();
}
const loading = ref(false);
const error = ref("");
const promptError = ref("");
const comment = ref("");
/** 며칠 일정으로 받을지. 길의 일차 수가 바뀌면 따라간다. */
const dayCount = ref(props.days);
watch(
  () => props.days,
  (days) => {
    dayCount.value = days;
  },
);

async function request() {
  if (!props.sidoCode) {
    error.value = "시·도를 먼저 골라 주세요.";
    return;
  }
  if (!prompt.value.trim()) {
    promptError.value = "여행 조건을 입력해 주세요.";
    return;
  }
  // 한 번 추천받은 뒤에는 지금 길을 함께 보내 고쳐 달라고 한다.
  const refining = comment.value !== "" && props.places.length > 0;
  // 바뀌는 내용이 있으면 AI를 부르기 전에 묻는다. 기다린 뒤에 취소하지 않게 한다.
  if (
    refining
      ? props.edited &&
        !window.confirm("직접 고친 장소, 시간, 메모가 추천 결과로 바뀝니다. 다시 추천받을까요?")
      : props.places.length > 0 &&
        !window.confirm("추천 결과로 장소 목록을 바꿉니다. 지금 담은 장소는 사라집니다. 받을까요?")
  )
    return;
  loading.value = true;
  error.value = "";
  promptError.value = "";
  try {
    const result = await recommendCourse({
      sidoCode: props.sidoCode,
      days: dayCount.value,
      prompt: prompt.value.trim(),
      ...(refining && { previousItems: props.places }),
    });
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
  <!-- 위아래 먹선 사이에 놓인 AI 추천 칸: 며칠, 여행 조건, 자주 쓰는 조건, 추천 받기 -->
  <div class="ai">
    <p class="label">
      AI 추천 ·
      <template v-if="sidoCode"
        >{{ SIDO[sidoCode] }}의 장소 추천 글 안에서 골라 일정을 짜 드려요</template
      >
      <template v-else>시·도를 먼저 골라 주세요</template>
    </p>
    <label class="days">
      <span class="label">며칠 일정</span>
      <select v-model.number="dayCount" class="pick" name="days" :disabled="loading">
        <option v-for="n in 7" :key="n" :value="n">{{ n }}일</option>
      </select>
    </label>
    <label>
      <span class="sr-only">여행 조건</span>
      <textarea
        v-model="prompt"
        name="prompt"
        rows="3"
        maxlength="500"
        :placeholder="
          comment
            ? '예) 더 여유롭게, 맛집 위주로 바꿔 줘'
            : '여행 조건. 예) 부모님과 많이 걷지 않는 길로 추천해 줘'
        "
        :disabled="loading"
      ></textarea>
    </label>
    <div class="row quick">
      <button
        v-for="text in QUICK"
        :key="text"
        type="button"
        class="chip"
        :disabled="loading"
        @click="addQuick(text)"
      >
        + {{ text }}
      </button>
      <button
        v-if="speech.supported"
        type="button"
        class="mic"
        :aria-pressed="speech.listening.value"
        :disabled="loading"
        @click="toggleSpeech"
      >
        {{ speech.listening.value ? "● 듣는 중… 누르면 멈춤" : "말로 입력" }}
      </button>
    </div>
    <small v-if="speech.error.value" role="alert">{{ speech.error.value }}</small>
    <small v-if="promptError" role="alert">{{ promptError }}</small>
    <p v-if="error" role="alert">{{ error }}</p>
    <div class="row end">
      <span v-if="loading" class="muted" role="status">추천을 만들고 있어요…</span>
      <button type="button" class="main" :disabled="loading" @click="request">
        {{ comment ? "다시 추천" : "추천 받기" }}
      </button>
    </div>
    <div v-if="comment" class="comment">
      <span class="label">추천 이유</span>
      <p>{{ comment }}</p>
    </div>
  </div>
</template>

<style scoped>
.ai {
  display: grid;
  gap: 10px;
  width: 100%;
  padding: 14px 0;
  border-block: 1px solid var(--color-rule);
}
.ai p {
  margin: 0;
}
.ai p.label {
  white-space: normal;
}
label {
  display: grid;
  gap: 4px;
}
.days {
  display: flex;
  align-items: center;
  gap: 10px;
}
.end {
  justify-content: flex-end;
}
/* 자주 쓰는 조건: 누르면 조건 칸에 덧붙는다 */
.quick {
  gap: 4px 14px;
}
.quick .chip {
  min-height: 32px;
  padding: 0;
  border: 0;
  cursor: pointer;
}
.quick .chip:hover:where(:not(:disabled)) {
  background: none;
  color: var(--color-text);
  text-decoration: underline;
}
.mic {
  min-height: 32px;
  margin-left: auto;
  padding: 0 10px;
}
.mic[aria-pressed="true"] {
  border-color: var(--color-danger);
  background: var(--color-danger-bg);
  color: var(--color-danger);
}
.comment {
  display: grid;
  gap: 4px;
  padding-top: 10px;
  border-top: 1px solid var(--color-border);
}
.comment p {
  white-space: pre-wrap;
}
</style>
