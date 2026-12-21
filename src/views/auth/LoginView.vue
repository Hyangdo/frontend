<script setup lang="ts">
import { ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { toApiError } from "@/api/http";
import { useAuthStore } from "@/stores/auth";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const loginId = ref("");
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
    if (apiError?.code === "LOGIN_FAILED") {
      error.value = "아이디 또는 비밀번호가 맞지 않습니다.";
    } else if (apiError?.fieldErrors?.length) {
      fieldErrors.value = Object.fromEntries(apiError.fieldErrors.map((f) => [f.field, f.reason]));
    } else {
      error.value = apiError?.message ?? "로그인하지 못했습니다. 잠시 후 다시 시도해 주세요.";
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <section class="wrap auth">
    <form class="card auth-form" @submit.prevent="submit">
      <h1>로그인</h1>

      <label>
        아이디
        <input v-model="loginId" name="loginId" autocomplete="username" required />
      </label>
      <p v-if="fieldErrors.loginId" class="error">{{ fieldErrors.loginId }}</p>

      <label>
        비밀번호
        <input
          v-model="password"
          name="password"
          type="password"
          autocomplete="current-password"
          required
        />
      </label>
      <p v-if="fieldErrors.password" class="error">{{ fieldErrors.password }}</p>

      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <button type="submit" class="pri" :disabled="submitting || !loginId.trim() || !password">
        로그인
      </button>
      <p class="muted">
        아직 회원이 아니라면 <RouterLink :to="{ name: 'signup' }">회원가입</RouterLink>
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

.error {
  margin: 0;
  color: var(--acc);
  font-size: 14px;
}

.muted {
  margin: 0;
  text-align: center;
}
</style>
