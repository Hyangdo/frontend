<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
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
  <!-- 읽는 화면(자유게시판 글 상세)과 같은 가운데 한 단. 첫 줄에 뒤로와 지역, 그 아래 제목·먹선·본문을 그 모양 그대로 쓴다 -->
  <div class="free-form">
    <div class="column">
      <p v-if="loading" role="status">글을 불러오는 중…</p>
      <p v-else-if="loadError" role="alert">{{ loadError }}</p>

      <form v-else @submit.prevent="submit">
        <div class="acts">
          <div class="crumbs">
            <button type="button" class="back" @click="router.back()">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m14 6-6 6 6 6" />
              </svg>
              <span class="sr-only">뒤로</span>
            </button>
            <RouterLink class="label" :to="{ name: 'board', query: { tab: 'free' } }"
              >자유게시판</RouterLink
            >
            <h1 class="label">· {{ editId === null ? "글쓰기" : "글 수정" }}</h1>
          </div>
          <select v-model="sido" class="pick" name="sidoCode" aria-label="시·도" required>
            <option value="" disabled>시·도 선택</option>
            <option v-for="code in SIDO_ORDER" :key="code" :value="code">{{ SIDO[code] }}</option>
          </select>
        </div>
        <p v-if="fieldErrors.sidoCode" class="error">{{ fieldErrors.sidoCode }}</p>

        <input
          v-model="title"
          class="pen big"
          name="title"
          maxlength="100"
          aria-label="제목"
          placeholder="제목"
          required
        />
        <p v-if="fieldErrors.title" class="error">{{ fieldErrors.title }}</p>

        <textarea
          v-model="content"
          class="pen"
          name="content"
          rows="10"
          aria-label="본문"
          placeholder="길 위에서 겪은 일이나 궁금한 것을 적어 주세요."
          required
        ></textarea>
        <p v-if="fieldErrors.content" class="error">{{ fieldErrors.content }}</p>

        <p v-if="error" class="error" role="alert">{{ error }}</p>

        <div class="row end">
          <button type="button" class="quiet" @click="router.back()">취소</button>
          <button type="submit" class="main" :disabled="!canSubmit">
            {{ editId === null ? "등록" : "저장" }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
/* 다른 화면의 구역처럼 상단바 바로 아래 먹선에서 시작한다 */
.free-form {
  margin: 0 16px 64px;
  padding-top: 12px;
  border-top: 1px solid var(--color-rule);
}
.column {
  width: min(100%, 44rem);
  margin: 28px auto 0;
}
form {
  display: grid;
  gap: 14px;
}
/* 화면 이름은 첫 줄의 라벨로 적는다 */
h1 {
  margin: 0;
}
p {
  margin: 0;
}
.end {
  justify-content: flex-end;
  margin-top: 6px;
}
@media (max-width: 800px) {
  .column {
    margin-top: 8px;
  }
}
</style>
