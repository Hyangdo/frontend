<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink, useRouter } from "vue-router";
import { fieldErrorMap, toApiError } from "@/api/http";
import ArrowIcon from "@/components/ArrowIcon.vue";
import { checkLoginId, signup } from "@/api/members";
import { LOGIN_ID_HINT, LOGIN_ID_RULE, PASSWORD_HINT, PASSWORD_RULE } from "@/lib/memberRules";

const router = useRouter();

const loginId = ref("");
const password = ref("");
const passwordConfirm = ref("");
const nickname = ref("");

/** 중복 확인을 통과한 아이디. 입력한 아이디와 다르면 다시 확인해야 한다. */
const checkedId = ref<string | null>(null);
const idMessage = ref("");
const checking = ref(false);
const submitting = ref(false);
const error = ref("");
const fieldErrors = ref<Record<string, string>>({});

const trimmedId = computed(() => loginId.value.trim());
const idValid = computed(() => LOGIN_ID_RULE.test(trimmedId.value));
const passwordValid = computed(() => PASSWORD_RULE.test(password.value));
const idChecked = computed(() => checkedId.value !== null && checkedId.value === trimmedId.value);
const passwordMismatch = computed(
  () => passwordConfirm.value !== "" && password.value !== passwordConfirm.value,
);
const canSubmit = computed(
  () =>
    idChecked.value &&
    passwordValid.value &&
    password.value === passwordConfirm.value &&
    nickname.value.trim() !== "" &&
    !submitting.value,
);

function onIdInput() {
  checkedId.value = null;
  idMessage.value = "";
}

async function checkId() {
  const id = trimmedId.value;
  checking.value = true;
  idMessage.value = "";
  try {
    const available = await checkLoginId(id);
    checkedId.value = available ? id : null;
    idMessage.value = available ? "사용할 수 있는 아이디입니다." : "이미 쓰고 있는 아이디입니다.";
  } catch (e) {
    idMessage.value = toApiError(e)?.message ?? "중복 확인을 하지 못했습니다.";
  } finally {
    checking.value = false;
  }
}

async function submit() {
  submitting.value = true;
  error.value = "";
  fieldErrors.value = {};
  try {
    await signup({
      loginId: trimmedId.value,
      password: password.value,
      nickname: nickname.value.trim(),
    });
    // 방금 만든 아이디를 로그인 화면에 채워 둔다.
    await router.push({ name: "login", query: { loginId: trimmedId.value } });
  } catch (e) {
    const apiError = toApiError(e);
    const fields = fieldErrorMap(apiError);
    if (apiError?.code === "LOGIN_ID_TAKEN") {
      checkedId.value = null;
      idMessage.value = "이미 쓰고 있는 아이디입니다.";
    } else if (fields) {
      fieldErrors.value = fields;
    } else {
      error.value = apiError?.message ?? "가입하지 못했습니다. 잠시 후 다시 시도해 주세요.";
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <!-- 로그인과 같은 가운데 한 단 -->
  <div class="auth">
    <form @submit.prevent="submit">
      <h1>회원가입</h1>
      <p class="sub">향도에서 나만의 길을 그리고 나눠 보세요</p>

      <label class="label" for="signup-login-id">아이디</label>
      <div class="id-row">
        <input
          id="signup-login-id"
          v-model="loginId"
          class="pen"
          name="loginId"
          autocomplete="username"
          required
          @input="onIdInput"
        />
        <button type="button" :disabled="!idValid || checking || idChecked" @click="checkId">
          중복 확인
        </button>
      </div>
      <p :class="trimmedId && !idValid ? 'error' : 'muted'">{{ LOGIN_ID_HINT }}</p>
      <p v-if="idMessage" :class="idChecked ? 'ok' : 'error'" role="status">{{ idMessage }}</p>
      <p v-if="fieldErrors.loginId" class="error">{{ fieldErrors.loginId }}</p>

      <label class="field">
        <span class="label">비밀번호</span>
        <input
          v-model="password"
          class="pen"
          name="password"
          type="password"
          autocomplete="new-password"
          required
        />
      </label>
      <p :class="password && !passwordValid ? 'error' : 'muted'">{{ PASSWORD_HINT }}</p>
      <p v-if="fieldErrors.password" class="error">{{ fieldErrors.password }}</p>

      <label class="field">
        <span class="label">비밀번호 확인</span>
        <input
          v-model="passwordConfirm"
          class="pen"
          name="passwordConfirm"
          type="password"
          autocomplete="new-password"
          required
        />
      </label>
      <p v-if="passwordMismatch" class="error">비밀번호가 서로 다릅니다.</p>

      <label class="field">
        <span class="label">닉네임</span>
        <input v-model="nickname" class="pen" name="nickname" autocomplete="nickname" required />
      </label>
      <p v-if="fieldErrors.nickname" class="error">{{ fieldErrors.nickname }}</p>

      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <button type="submit" class="main wide" :disabled="!canSubmit">가입하기</button>
      <p class="swap">
        이미 회원이라면
        <RouterLink :to="{ name: 'login' }">로그인 <ArrowIcon /></RouterLink>
      </p>
    </form>
  </div>
</template>

<style scoped>
/* 다른 화면의 구역처럼 상단바 바로 아래 먹선에서 시작하고, 가운데 좁은 한 단에 적는다 */
.auth {
  display: grid;
  place-items: center;
  min-height: calc(100vh - var(--header-height) - 64px);
  margin: 0 16px 64px;
  padding-block: 48px;
  border-top: 1px solid var(--color-rule);
}
form {
  display: grid;
  gap: 16px;
  width: min(100%, 24rem);
}
h1 {
  margin: 0;
  font-size: var(--text-3xl);
}
p {
  margin: 0;
}
.sub {
  margin-bottom: 12px;
  color: var(--color-text-muted);
}
.field {
  display: grid;
  gap: 2px;
}
.field > .label,
label.label {
  color: var(--color-text-muted);
}
/* 칸을 채우는 먹 버튼 */
.wide {
  width: 100%;
  min-height: 48px;
  margin-top: 8px;
}
/* 로그인과 회원가입을 오가는 줄 */
.swap {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}
.swap a {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--color-text);
}
/* 아이디 칸과 중복 확인 버튼을 한 줄에. 라벨 바로 아래에 붙인다 */
.id-row {
  display: flex;
  align-items: end;
  gap: 8px;
  margin-top: -14px;
}
.id-row button {
  flex: none;
}
.ok {
  color: var(--color-success);
  font-size: var(--text-sm);
}
</style>
