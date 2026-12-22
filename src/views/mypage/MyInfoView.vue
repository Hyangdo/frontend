<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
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

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("ko-KR");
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
  <section class="wrap my-info">
    <h1>내 정보</h1>

    <p v-if="loading" class="muted">불러오는 중입니다.</p>

    <div v-else-if="loadFailed" class="card" role="alert">
      <p>내 정보를 불러오지 못했습니다.</p>
      <button type="button" @click="load">다시 시도</button>
    </div>

    <template v-else-if="detail">
      <form class="card form" @submit.prevent="save">
        <dl>
          <dt>아이디</dt>
          <dd>{{ detail.loginId }}</dd>
          <dt>가입일</dt>
          <dd>{{ formatDate(detail.createdAt) }}</dd>
        </dl>

        <label>
          닉네임
          <input
            v-model="nickname"
            name="nickname"
            autocomplete="nickname"
            required
            @input="saved = false"
          />
        </label>
        <p v-if="fieldErrors.nickname" class="error">{{ fieldErrors.nickname }}</p>

        <h2>비밀번호 변경</h2>
        <p class="muted">바꾸지 않으려면 비워 두세요.</p>
        <label>
          현재 비밀번호
          <input
            v-model="currentPassword"
            name="currentPassword"
            type="password"
            autocomplete="current-password"
          />
        </label>
        <p v-if="fieldErrors.currentPassword" class="error">{{ fieldErrors.currentPassword }}</p>
        <label>
          새 비밀번호
          <input
            v-model="newPassword"
            name="newPassword"
            type="password"
            autocomplete="new-password"
          />
        </label>
        <p class="muted">{{ PASSWORD_HINT }}</p>
        <p v-if="fieldErrors.newPassword" class="error">{{ fieldErrors.newPassword }}</p>

        <p v-if="saveError" class="error" role="alert">{{ saveError }}</p>
        <p v-if="saved" class="ok" role="status">저장했습니다.</p>

        <button type="submit" class="pri" :disabled="!canSave">저장</button>
      </form>

      <div class="card form withdraw">
        <h2>회원 탈퇴</h2>
        <button v-if="!withdrawOpen" type="button" class="danger" @click="withdrawOpen = true">
          회원 탈퇴
        </button>
        <form v-else class="form" @submit.prevent="withdraw">
          <p>
            탈퇴하면 바로 로그아웃되고, 같은 아이디로 다시 가입할 수 없습니다. 쓴 글은 지워지지 않고
            작성자가 ‘탈퇴한 회원’으로 표시됩니다.
          </p>
          <label>
            비밀번호 확인
            <input
              v-model="withdrawPassword"
              name="withdrawPassword"
              type="password"
              autocomplete="current-password"
              required
            />
          </label>
          <p v-if="withdrawError" class="error" role="alert">{{ withdrawError }}</p>
          <div class="row">
            <button type="button" class="quiet" @click="withdrawOpen = false">취소</button>
            <button type="submit" class="withdraw" :disabled="!withdrawPassword || withdrawing">
              탈퇴하기
            </button>
          </div>
        </form>
      </div>
    </template>
  </section>
</template>

<style scoped>
.my-info {
  display: grid;
  gap: 16px;
  max-width: 560px;
  padding-block: 48px;
}

.form {
  display: grid;
  gap: 12px;
}

dl {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 8px 16px;
  margin: 0;
}

dt {
  color: var(--color-text-muted);
}

dd {
  margin: 0;
}

label {
  display: grid;
  gap: 4px;
  font-weight: 500;
}

h2 {
  margin: 12px 0 0;
}

p {
  margin: 0;
}

.ok {
  color: var(--color-success);
  font-size: var(--text-sm);
}

.withdraw {
  border-color: var(--color-action-danger);
  background: var(--color-action-danger);
  color: var(--color-on-action-danger);
  font-weight: 700;
}
</style>
