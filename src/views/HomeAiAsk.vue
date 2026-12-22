<script setup lang="ts">
import { nextTick, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { recommendCourse, type AiCourseResponse } from "@/api/ai";
import { toApiError } from "@/api/http";
import ArrowIcon from "@/components/ArrowIcon.vue";
import InlinePick from "@/components/InlinePick.vue";
import { SIDO, type SidoCode } from "@/constants/sido";
import { useAuthStore } from "@/stores/auth";
import { readDraft, writeDraft } from "@/views/course/courseDraft";

// 홈의 끝 구역: 한 문장(어디에서, 며칠, 어떻게)을 채워 AI에게 길을 받는다.
// 받은 길은 그 자리에서 노선도로 보여 주고, 길 만들기의 '쓰다 만 길'로 넘긴다.
const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

/** 누르면 조건 글 끝에 덧붙는 말 */
const QUICK = ["부모님과", "아이와", "혼자", "뚜벅이", "맛집 위주", "여유롭게"];
const SIDO_OPTIONS = (Object.keys(SIDO) as SidoCode[]).map((value) => ({
  value,
  label: SIDO[value],
}));
const DAY_OPTIONS = Array.from({ length: 7 }, (_, i) => ({ value: i + 1, label: `${i + 1}일` }));

// 로그인하고 돌아오면 주소에 실어 둔 문장을 다시 채운다.
const query = route.query;
const sido = ref<SidoCode>(
  typeof query.aiSido === "string" && query.aiSido in SIDO ? (query.aiSido as SidoCode) : "50",
);
const days = ref(Math.min(7, Math.max(1, Number(query.aiDays) || 2)));
const prompt = ref(typeof query.ai === "string" ? query.ai.slice(0, 500) : "");
const root = ref<HTMLElement>();
onMounted(() => {
  if (prompt.value) void nextTick(() => root.value?.scrollIntoView?.());
});

const loading = ref(false);
const error = ref("");
const answer = ref<AiCourseResponse>();
/** answer를 받을 때 고른 시·도. 받은 뒤 문장을 바꿔도 넘기는 길은 그대로다 */
let answerSido: SidoCode = sido.value;

function addQuick(text: string) {
  if (prompt.value.includes(text)) return;
  const joined = prompt.value.trim() ? `${prompt.value.trim()}, ${text}` : text;
  if (joined.length <= 500) prompt.value = joined;
  error.value = "";
}

async function ask() {
  if (!prompt.value.trim()) return void (error.value = "어떻게 가고 싶은지 적어 주세요.");
  // AI 추천은 회원만 쓴다. 문장을 주소에 실어 두고 로그인하러 간다.
  if (!auth.isLoggedIn) {
    const back = router.resolve({
      name: "home",
      query: { ai: prompt.value.trim(), aiSido: sido.value, aiDays: days.value },
    });
    return void router.push({ name: "login", query: { redirect: back.fullPath } });
  }
  loading.value = true;
  error.value = "";
  try {
    answerSido = sido.value;
    answer.value = await recommendCourse({
      sidoCode: sido.value,
      days: days.value,
      prompt: prompt.value.trim(),
    });
  } catch (e) {
    error.value = toApiError(e)?.message ?? "AI에게 길을 받지 못했습니다. 잠시 후 다시 해 주세요.";
  } finally {
    loading.value = false;
  }
}

function daysOf(items: AiCourseResponse["items"]) {
  return [...new Set(items.map((p) => p.dayNo))]
    .sort((a, b) => a - b)
    .map((day) => ({
      day,
      stops: items.filter((p) => p.dayNo === day).sort((a, b) => a.visitOrder - b.visitOrder),
    }));
}

/** 받은 길을 길 만들기의 '쓰다 만 길'로 넘긴다. 거기서 이어서 쓰기를 누르면 채워진다. */
function make() {
  if (!answer.value) return;
  if (readDraft() && !window.confirm("쓰다 만 길이 있습니다. AI가 짠 길로 바꿀까요?")) return;
  writeDraft({
    title: answer.value.title ?? "",
    sidoCode: answerSido,
    visibility: "PUBLIC",
    hashtags: answer.value.hashtags,
    items: answer.value.items,
  });
  void router.push({ name: "course-maker" });
}

function toTop() {
  window.scrollTo({ top: 0, behavior: "smooth" });
}
</script>

<template>
  <section ref="root" class="ask" aria-label="AI에게 길 받기">
    <form :aria-busy="loading" @submit.prevent="ask">
      <p class="sentence">
        <InlinePick v-model="sido" label="어디에서" :options="SIDO_OPTIONS" :columns="4" />
        <span>에서</span>
        <InlinePick v-model="days" label="며칠" :options="DAY_OPTIONS" />
        <span>,</span>
        <input
          v-model="prompt"
          aria-label="어떻게"
          maxlength="500"
          placeholder="부모님과 여유롭게"
        />
      </p>
      <div class="row">
        <button v-for="text in QUICK" :key="text" type="button" @click="addQuick(text)">
          + {{ text }}
        </button>
        <button class="go" :disabled="loading">
          {{
            loading ? "길을 짜는 중…" : auth.isLoggedIn ? "AI에게 길 받기" : "로그인하고 길 받기"
          }}
          <ArrowIcon />
        </button>
      </div>
      <p v-if="error" role="alert">{{ error }}</p>
    </form>

    <!-- 받은 길: 화면 폭을 다 쓰는 노선도. 일차마다 한 줄, 점 아래에 장소 이름과 AI의 메모 -->
    <div v-if="answer" class="answer" aria-live="polite">
      <header>
        <div>
          <span class="label">[ AI가 짠 길 ]</span>
          <h3>{{ answer.title ?? "추천받은 길" }}</h3>
        </div>
        <button type="button" class="go" @click="make">이 길로 만들기 <ArrowIcon /></button>
      </header>
      <ol class="rails">
        <li
          v-for="d in daysOf(answer.items)"
          :key="d.day"
          :style="{ '--c': `var(--line-${d.day <= 7 ? d.day : 1})` }"
        >
          <span class="day">{{ d.day }}일차</span>
          <ol class="stops">
            <li v-for="(stop, k) in d.stops" :key="k">
              <strong>{{ stop.placeName }}</strong>
              <span v-if="stop.memo" class="memo">{{ stop.memo }}</span>
            </li>
          </ol>
        </li>
      </ol>
      <p>{{ answer.comment }}</p>
    </div>

    <footer>
      <span class="label">향도 · 여행자가 그린 여행길</span>
      <button type="button" @click="toTop">
        맨 위로
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 19V5M6 11l6-6 6 6" />
        </svg>
      </button>
    </footer>
  </section>
</template>

<style scoped>
/* 먹 바탕. 이 안에서는 색 토큰을 뒤집어 라벨과 버튼이 먹 위의 모양으로 바뀐다 */
.ask {
  --color-bg: var(--hd-ink-950);
  --color-text: var(--hd-ink-50);
  --color-text-secondary: var(--hd-ink-300);
  --color-text-muted: var(--hd-ink-300);
  --color-text-disabled: var(--hd-ink-500);
  --color-rule: var(--hd-ink-50);
  --color-border: color-mix(in srgb, var(--hd-ink-50) 22%, transparent);
  --color-focus-ring: var(--hd-ocher-300);
  --color-danger: #f0a898;
  /* 먹 위에서도 보이게 밝힌 일차 색 */
  --line-1: #7fb0ec;
  --line-2: #f08f7c;
  --line-3: #6fcf9f;
  --line-4: #c59ae8;
  --line-5: #e8a95c;
  --line-6: #5fc7d6;
  --line-7: #ef8fbd;
  display: grid;
  gap: clamp(32px, 4vw, 64px);
  /* 위 구역과 바로 붙지 않게 한지 여백을 넉넉히 둔다 */
  margin-top: clamp(128px, 17vw, 340px);
  padding: clamp(72px, 11vw, 200px) 16px 16px;
  background: var(--color-bg);
  color: var(--color-text);
}
form {
  display: grid;
  gap: clamp(16px, 2vw, 28px);
}
/* 문장이 곧 입력칸이다. 고르는 말(InlinePick)은 황토, 적는 말은 밑줄 위에 */
.sentence {
  /* 좁은 화면에서 고르는 상자(InlinePick)가 여기에 맞춰 열린다 */
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.1em 0.28em;
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(32px, 5.6vw, 116px);
  font-weight: 700;
  letter-spacing: -0.04em;
  line-height: 1.3;
}
.sentence input {
  flex: 1;
  width: auto;
  min-width: 5em;
  min-height: 0;
  padding: 0 0.08em;
  border: 0;
  border-bottom: 2px solid var(--color-rule);
  background: none;
  color: var(--color-text);
  font: inherit;
  letter-spacing: inherit;
  line-height: 1.2;
}
/* 네모난 초점 테두리 대신 밑줄을 황토색으로 바꿔 알린다 */
.sentence input:focus-visible {
  outline: none;
  border-bottom-color: var(--hd-ocher-300);
}
.sentence ::placeholder {
  color: var(--color-text-disabled);
  opacity: 1;
}
/* 대표 동작은 처음부터 채워 둔다 */
.go {
  white-space: nowrap;
  background: var(--color-text);
  color: var(--color-bg);
}
.go:hover:not(:disabled) {
  background: none;
  color: var(--color-text);
}
form .go {
  margin-left: auto;
}
[role="alert"] {
  margin: 0;
}
.answer {
  display: grid;
  gap: clamp(24px, 3vw, 48px);
  padding-top: 12px;
  border-top: 1px solid var(--color-rule);
}
.answer :is(h3, p, ol) {
  margin: 0;
}
.answer ol {
  padding: 0;
  list-style: none;
}
.answer header {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 16px;
}
.answer header div {
  display: grid;
  gap: 8px;
}
.answer h3 {
  font-size: clamp(var(--text-xl), 3vw, 56px);
  line-height: 1.25;
  word-break: keep-all;
}
.answer > p {
  max-width: 70ch;
  color: var(--color-text-muted);
  word-break: keep-all;
}
.rails {
  display: grid;
  gap: clamp(24px, 3vw, 48px);
}
.rails > li {
  display: grid;
  grid-template-columns: 5em minmax(0, 1fr);
  align-items: start;
}
.day {
  color: var(--c);
  font: 700 var(--text-xs) / 1 var(--font-mono);
  letter-spacing: 0.06em;
}
/* 장소는 한 줄을 고르게 나눠 선다 */
.stops {
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
}
.stops li {
  position: relative;
  display: grid;
  align-content: start;
  gap: 4px;
  padding: 28px 24px 0 0;
}
/* 점과, 다음 점까지 가는 일차 색 선 */
.stops li::before {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
  width: 14px;
  height: 14px;
  border: 3px solid var(--c);
  border-radius: 50%;
  background: var(--color-bg);
  content: "";
}
.stops li:not(:last-child)::after {
  position: absolute;
  top: 6px;
  right: 0;
  left: 10px;
  height: 2px;
  background: var(--c);
  content: "";
}
.stops strong {
  font-family: var(--font-display);
  font-size: clamp(var(--text-lg), 2.6vw, 52px);
  letter-spacing: -0.03em;
  line-height: 1.2;
  word-break: keep-all;
}
.memo {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}
footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: clamp(24px, 5vw, 96px);
}
/* 좁은 화면: 장소를 위에서 아래로 세우고 선은 왼쪽에 세로로 */
@media (max-width: 800px) {
  .rails > li {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
  .stops {
    grid-auto-flow: row;
  }
  .stops li {
    padding: 0 0 20px 28px;
  }
  .stops li::before {
    top: 6px;
  }
  .stops li:not(:last-child)::after {
    top: 12px;
    right: auto;
    bottom: -6px;
    left: 6px;
    width: 2px;
    height: auto;
  }
}
</style>
