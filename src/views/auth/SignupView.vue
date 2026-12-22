<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink, useRouter } from "vue-router";
import { fieldErrorMap, toApiError } from "@/api/http";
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
  <section class="wrap auth">
    <form class="card auth-form" @submit.prevent="submit">
      <h1>회원가입</h1>

      <label for="signup-login-id">아이디</label>
      <div class="id-row">
        <input
          id="signup-login-id"
          v-model="loginId"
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

      <label>
        비밀번호
        <input
          v-model="password"
          name="password"
          type="password"
          autocomplete="new-password"
          required
        />
      </label>
      <p :class="password && !passwordValid ? 'error' : 'muted'">{{ PASSWORD_HINT }}</p>
      <p v-if="fieldErrors.password" class="error">{{ fieldErrors.password }}</p>

      <label>
        비밀번호 확인
        <input
          v-model="passwordConfirm"
          name="passwordConfirm"
          type="password"
          autocomplete="new-password"
          required
        />
      </label>
      <p v-if="passwordMismatch" class="error">비밀번호가 서로 다릅니다.</p>

      <label>
        닉네임
        <input v-model="nickname" name="nickname" autocomplete="nickname" required />
      </label>
      <p v-if="fieldErrors.nickname" class="error">{{ fieldErrors.nickname }}</p>

      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <button type="submit" class="pri" :disabled="!canSubmit">가입하기</button>
      <p class="muted center">
        이미 회원이라면 <RouterLink :to="{ name: 'login' }">로그인</RouterLink>
      </p>
    </form>
  </section>
</template>

<style scoped>
.auth {
  padding-block: 48px;
}

.auth-form {
  display: grid;
  gap: 12px;
  max-width: 420px;
  margin-inline: auto;
  padding: 24px;
}

label {
  display: grid;
  gap: 4px;
  font-weight: 500;
}

.id-row {
  display: flex;
  gap: 8px;
  margin-top: -8px;
}

.id-row button {
  flex: none;
}

.ok {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-success);
}

.center {
  margin: 0;
  text-align: center;
}
</style>
