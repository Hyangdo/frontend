<script setup lang="ts">
import { ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { fieldErrorMap, toApiError } from "@/api/http";
import ArrowIcon from "@/components/ArrowIcon.vue";
import { useAuthStore } from "@/stores/auth";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

// 회원가입에서 넘어오면 방금 만든 아이디가 주소에 실려 온다.
const loginId = ref(typeof route.query.loginId === "string" ? route.query.loginId : "");
const password = ref("");
const submitting = ref(false);
const error = ref("");
const fieldErrors = ref<Record<string, string>>({});

/** 사이트 안의 경로만 돌아갈 곳으로 받는다. 없거나 바깥 주소면 홈. */
function redirectTarget() {
  const redirect = route.query.redirect;
  if (typeof redirect === "string" && redirect.startsWith("/") && !redirect.startsWith("//")) {
    return redirect;
  }
  return { name: "home" };
}

async function submit() {
  submitting.value = true;
  error.value = "";
  fieldErrors.value = {};
  try {
    await auth.login(loginId.value.trim(), password.value);
    await router.replace(redirectTarget());
  } catch (e) {
    const apiError = toApiError(e);
    const fields = fieldErrorMap(apiError);
    if (apiError?.code === "LOGIN_FAILED") {
      error.value = "아이디 또는 비밀번호가 맞지 않습니다.";
    } else if (fields) {
      fieldErrors.value = fields;
    } else {
      error.value = apiError?.message ?? "로그인하지 못했습니다. 잠시 후 다시 시도해 주세요.";
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="auth">
    <form @submit.prevent="submit">
      <h1>로그인</h1>
      <p class="sub">길을 그리고 글을 남기려면 로그인해 주세요</p>

      <label class="field">
        <span class="label">아이디</span>
        <input v-model="loginId" class="pen" name="loginId" autocomplete="username" required />
      </label>
      <p v-if="fieldErrors.loginId" class="error">{{ fieldErrors.loginId }}</p>

      <label class="field">
        <span class="label">비밀번호</span>
        <input
          v-model="password"
          class="pen"
          name="password"
          type="password"
          autocomplete="current-password"
          required
        />
      </label>
      <p v-if="fieldErrors.password" class="error">{{ fieldErrors.password }}</p>

      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <button
        type="submit"
        class="main wide"
        :disabled="submitting || !loginId.trim() || !password"
      >
        로그인
      </button>
      <p class="swap">
        아직 회원이 아니라면
        <RouterLink :to="{ name: 'signup' }">회원가입 <ArrowIcon /></RouterLink>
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
</style>
