<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink, useRouter } from "vue-router";
import { fieldErrorMap, toApiError } from "@/api/http";
import type { MemberDetail } from "@/api/types";
import { PASSWORD_HINT } from "@/lib/memberRules";
import { useAuthStore } from "@/stores/auth";

const auth = useAuthStore();
const router = useRouter();

const detail = ref<MemberDetail | null>(null);
const loading = ref(false);
const loadFailed = ref(false);

const nickname = ref("");
const currentPassword = ref("");
const newPassword = ref("");
const saving = ref(false);
const saved = ref(false);
const saveError = ref("");
const fieldErrors = ref<Record<string, string>>({});

const withdrawOpen = ref(false);
const withdrawPassword = ref("");
const withdrawing = ref(false);
const withdrawError = ref("");

const nicknameChanged = computed(
  () => detail.value !== null && nickname.value.trim() !== detail.value.nickname,
);
const canSave = computed(
  () =>
    !saving.value &&
    nickname.value.trim() !== "" &&
    (nicknameChanged.value || newPassword.value !== "") &&
    (newPassword.value === "" || currentPassword.value !== ""),
);

/** 가입일을 다른 화면의 날짜처럼 2026.12.22로 적는다. */
function formatDate(value: string) {
  return value.slice(0, 10).replaceAll("-", ".");
}

/** 서버 오류에서 화면에 보여줄 문장을 고른다. 입력값 오류는 fieldErrors에 담는다. */
function errorMessage(e: unknown, fallback: string) {
  const apiError = toApiError(e);
  const fields = fieldErrorMap(apiError);
  if (apiError?.code === "PASSWORD_MISMATCH") return "현재 비밀번호가 맞지 않습니다.";
  if (fields) {
    fieldErrors.value = fields;
    return "";
  }
  return apiError?.message ?? fallback;
}

async function load() {
  loading.value = true;
  loadFailed.value = false;
  try {
    detail.value = await auth.fetchMe();
    nickname.value = detail.value.nickname;
  } catch {
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

async function save() {
  saving.value = true;
  saved.value = false;
  saveError.value = "";
  fieldErrors.value = {};
  try {
    detail.value = await auth.updateMe({
      ...(nicknameChanged.value && { nickname: nickname.value.trim() }),
      // 새 비밀번호를 넣었을 때만 비밀번호를 보낸다.
      ...(newPassword.value && {
        currentPassword: currentPassword.value,
        newPassword: newPassword.value,
      }),
    });
    nickname.value = detail.value.nickname;
    currentPassword.value = "";
    newPassword.value = "";
    saved.value = true;
  } catch (e) {
    saveError.value = errorMessage(e, "저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
  } finally {
    saving.value = false;
  }
}

async function withdraw() {
  withdrawing.value = true;
  withdrawError.value = "";
  try {
    await auth.withdraw(withdrawPassword.value);
    await router.push({ name: "home" });
  } catch (e) {
    const apiError = toApiError(e);
    withdrawError.value =
      apiError?.code === "PASSWORD_MISMATCH"
        ? "비밀번호가 맞지 않습니다."
        : (apiError?.message ?? "탈퇴하지 못했습니다. 잠시 후 다시 시도해 주세요.");
  } finally {
    withdrawing.value = false;
  }
}

void load();
</script>

<template>
  <!-- 홈의 구역과 같은 짜임. 먹선 아래 왼쪽에 제목과 설명, 오른쪽에 입력칸. 회원 탈퇴는 아래 구역으로 따로 둔다 -->
  <div class="my-info">
    <section class="section">
      <header class="lede">
        <div class="crumbs">
          <RouterLink class="btn back" :to="{ name: 'mypage' }">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m14 6-6 6 6 6" />
            </svg>
            <span class="sr-only">나의 공간으로</span>
          </RouterLink>
          <RouterLink class="label" :to="{ name: 'mypage' }">나의 공간</RouterLink>
        </div>
        <h1>내 정보</h1>
        <!-- 바꿀 수 없는 정보는 글의 글쓴이 줄처럼 제목 아래 한 줄로 -->
        <p v-if="detail" class="label">
          {{ detail.loginId }} · {{ formatDate(detail.createdAt) }} 가입
        </p>
        <p>닉네임과 비밀번호를 바꿀 수 있어요</p>
      </header>

      <p v-if="loading" class="muted">불러오는 중입니다.</p>

      <div v-else-if="loadFailed" class="failed" role="alert">
        <p>내 정보를 불러오지 못했습니다.</p>
        <button type="button" @click="load">다시 시도</button>
      </div>

      <form v-else-if="detail" class="form" @submit.prevent="save">
        <label class="field">
          <span class="label">닉네임</span>
          <input
            v-model="nickname"
            class="pen mid"
            name="nickname"
            autocomplete="nickname"
            required
            @input="saved = false"
          />
        </label>
        <p v-if="fieldErrors.nickname" class="error">{{ fieldErrors.nickname }}</p>

        <div class="group">
          <h2>비밀번호 변경</h2>
          <p class="muted">바꾸지 않으려면 비워 두세요.</p>
        </div>
        <label class="field">
          <span class="label">현재 비밀번호</span>
          <input
            v-model="currentPassword"
            class="pen"
            name="currentPassword"
            type="password"
            autocomplete="current-password"
          />
        </label>
        <p v-if="fieldErrors.currentPassword" class="error">{{ fieldErrors.currentPassword }}</p>
        <label class="field">
          <span class="label">새 비밀번호</span>
          <input
            v-model="newPassword"
            class="pen"
            name="newPassword"
            type="password"
            autocomplete="new-password"
          />
        </label>
        <p class="muted">{{ PASSWORD_HINT }}</p>
        <p v-if="fieldErrors.newPassword" class="error">{{ fieldErrors.newPassword }}</p>

        <p v-if="saveError" class="error" role="alert">{{ saveError }}</p>

        <div class="row end">
          <p v-if="saved" class="ok" role="status">저장했습니다.</p>
          <button type="submit" class="main" :disabled="!canSave">저장</button>
        </div>
      </form>
    </section>

    <section v-if="detail" class="section">
      <header class="lede">
        <h2>회원 탈퇴</h2>
        <p>탈퇴하면 같은 아이디로 다시 가입할 수 없어요</p>
      </header>
      <div class="form withdraw">
        <div v-if="!withdrawOpen">
          <button type="button" class="leave" @click="withdrawOpen = true">회원 탈퇴</button>
        </div>
        <form v-else class="form" @submit.prevent="withdraw">
          <p>
            탈퇴하면 바로 로그아웃되고, 같은 아이디로 다시 가입할 수 없습니다. 쓴 글은 지워지지 않고
            작성자가 ‘탈퇴한 회원’으로 표시됩니다.
          </p>
          <label class="field">
            <span class="label">비밀번호 확인</span>
            <input
              v-model="withdrawPassword"
              class="pen"
              name="withdrawPassword"
              type="password"
              autocomplete="current-password"
              required
            />
          </label>
          <p v-if="withdrawError" class="error" role="alert">{{ withdrawError }}</p>
          <div class="row end">
            <button type="button" class="quiet" @click="withdrawOpen = false">취소</button>
            <button type="submit" class="go" :disabled="!withdrawPassword || withdrawing">
              탈퇴하기
            </button>
          </div>
        </form>
      </div>
    </section>
  </div>
</template>

<style scoped>
.my-info {
  padding-bottom: 64px;
}
/* 마지막 구역 아래에는 구역 사이 여백을 두지 않는다 */
.section:last-child {
  margin-bottom: 0;
}
h1,
h2,
p {
  margin: 0;
}
/* 입력칸 묶음: 한 줄이 너무 길어지지 않는 폭으로 */
.form {
  display: grid;
  gap: 14px;
  max-width: 32rem;
}
.failed {
  display: grid;
  justify-items: start;
  gap: 10px;
}
.lede p.label {
  color: var(--color-text-secondary);
  white-space: normal;
}
/* 탈퇴는 드물게 쓰는 동작이라 구역 제목을 한 단계 낮춘다 */
.section + .section .lede h2 {
  font-size: var(--text-2xl);
}
.field {
  display: grid;
  gap: 2px;
}
.field > .label {
  color: var(--color-text-muted);
}
/* 비밀번호 변경: 먹선 아래 작은 제목으로 한 묶음을 연다 */
.group {
  display: grid;
  gap: 4px;
  margin-top: 26px;
  padding-top: 14px;
  border-top: 1px solid var(--color-border);
}
.group h2 {
  font-size: var(--text-xl);
}
.end {
  justify-content: flex-end;
  margin-top: 6px;
}
.ok {
  color: var(--color-success);
  font-size: var(--text-sm);
}
/* 탈퇴: 여는 버튼은 붉은 먹선, 확정 버튼은 붉게 채운다 */
.leave {
  border-color: var(--color-danger);
  color: var(--color-danger);
}
.leave:hover:where(:not(:disabled)),
.go {
  border-color: var(--color-action-danger);
  background: var(--color-action-danger);
  color: var(--color-on-action-danger);
}
/* 넓은 화면: 제목과 오른쪽 첫 줄의 글줄을 맞춘다 */
@media (min-width: 1101px) {
  .lede,
  .form {
    align-self: baseline;
  }
}
</style>
