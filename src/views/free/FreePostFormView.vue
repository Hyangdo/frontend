<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { createFreePost, getFreePost, updateFreePost } from "@/api/freePosts";
import { fieldErrorMap, toApiError } from "@/api/http";
import { useResource } from "@/composables/useResource";
import { SIDO, SIDO_ORDER, type SidoCode } from "@/constants/sido";
import { useAuthStore } from "@/stores/auth";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const editId = computed(() =>
  typeof route.params.id === "string" ? Number(route.params.id) : null,
);

const sido = ref<SidoCode | "">("");
const title = ref("");
const content = ref("");

const saving = ref(false);
const error = ref("");
const fieldErrors = ref<Record<string, string>>({});

const canSubmit = computed(
  () =>
    !saving.value && sido.value !== "" && title.value.trim() !== "" && content.value.trim() !== "",
);

// 수정 화면은 기존 값을 채운다. 작성자가 아니면 상세로 돌려보낸다.
const {
  loading,
  error: loadFailed,
  notFound,
} = useResource(() => route.params.id, getFreePost, {
  fallback: "글을 불러오지 못했습니다.",
  onLoaded: async (post) => {
    if (post.author.memberId !== auth.member?.memberId) {
      await router.replace({ name: "free-post-detail", params: { id: post.freePostId } });
      return;
    }
    sido.value = post.sidoCode;
    title.value = post.title;
    content.value = post.content;
  },
});
const loadError = computed(() => (notFound.value ? "찾을 수 없는 글입니다." : loadFailed.value));

async function submit() {
  if (!canSubmit.value || !sido.value) return;
  const body = { sidoCode: sido.value, title: title.value.trim(), content: content.value.trim() };
  saving.value = true;
  error.value = "";
  fieldErrors.value = {};
  try {
    const id =
      editId.value === null
        ? await createFreePost(body)
        : (await updateFreePost(editId.value, body)).freePostId;
    await router.push({ name: "free-post-detail", params: { id } });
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
  <section class="wrap post-form">
    <h1>{{ editId === null ? "자유게시판 글쓰기" : "자유게시판 글 수정" }}</h1>

    <p v-if="loading" role="status">글을 불러오는 중…</p>
    <p v-else-if="loadError" role="alert">{{ loadError }}</p>

    <form v-else class="card form" @submit.prevent="submit">
      <label>
        시·도
        <select v-model="sido" name="sidoCode" required>
          <option value="" disabled>시·도 선택</option>
          <option v-for="code in SIDO_ORDER" :key="code" :value="code">{{ SIDO[code] }}</option>
        </select>
      </label>
      <p v-if="fieldErrors.sidoCode" class="error">{{ fieldErrors.sidoCode }}</p>

      <label>
        제목
        <input v-model="title" name="title" maxlength="100" required />
      </label>
      <p v-if="fieldErrors.title" class="error">{{ fieldErrors.title }}</p>

      <label>
        본문
        <textarea v-model="content" name="content" rows="12" required></textarea>
      </label>
      <p v-if="fieldErrors.content" class="error">{{ fieldErrors.content }}</p>

      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <div class="row end">
        <button type="button" class="quiet" @click="router.back()">취소</button>
        <button type="submit" class="pri" :disabled="!canSubmit">
          {{ editId === null ? "등록" : "저장" }}
        </button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.post-form {
  max-width: 880px;
  padding-block: 32px 64px;
}
.form {
  display: grid;
  gap: 12px;
}
label {
  display: grid;
  gap: 4px;
  font-weight: 500;
}
textarea {
  resize: vertical;
}
p {
  margin: 0;
}
[role="alert"] {
  font-size: var(--text-sm);
}
.end {
  justify-content: flex-end;
}
</style>
