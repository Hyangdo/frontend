<script setup lang="ts">
import axios from "axios";
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { toApiError } from "@/api/http";
import { createNotice, getNotice, updateNotice } from "@/api/notices";

const route = useRoute();
const router = useRouter();

const editId = computed(() =>
  typeof route.params.id === "string" ? Number(route.params.id) : null,
);

const title = ref("");
const content = ref("");

const loading = ref(false);
const loadError = ref("");
const saving = ref(false);
const error = ref("");
const fieldErrors = ref<Record<string, string>>({});

const canSubmit = computed(
  () => !saving.value && title.value.trim() !== "" && content.value.trim() !== "",
);

// 수정 화면은 기존 값을 채운다. 운영자 확인은 라우터 가드가 한다.
watch(
  editId,
  async (id, _, cleanup) => {
    if (id === null) return;
    const controller = new AbortController();
    cleanup(() => controller.abort());
    loading.value = true;
    loadError.value = "";
    try {
      const notice = await getNotice(id, controller.signal);
      if (controller.signal.aborted) return;
      title.value = notice.title;
      content.value = notice.content;
    } catch (e) {
      if (controller.signal.aborted) return;
      loadError.value =
        axios.isAxiosError(e) && e.response?.status === 404
          ? "찾을 수 없는 공지입니다."
          : (toApiError(e)?.message ?? "공지를 불러오지 못했습니다.");
    } finally {
      if (!controller.signal.aborted) loading.value = false;
    }
  },
  { immediate: true },
);

async function submit() {
  if (!canSubmit.value) return;
  const body = { title: title.value.trim(), content: content.value.trim() };
  saving.value = true;
  error.value = "";
  fieldErrors.value = {};
  try {
    const id =
      editId.value === null
        ? await createNotice(body)
        : (await updateNotice(editId.value, body)).noticeId;
    await router.push({ name: "notice-detail", params: { id } });
  } catch (e) {
    const apiError = toApiError(e);
    if (apiError?.fieldErrors?.length) {
      fieldErrors.value = Object.fromEntries(apiError.fieldErrors.map((f) => [f.field, f.reason]));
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
    <h1>{{ editId === null ? "공지 쓰기" : "공지 수정" }}</h1>

    <p v-if="loading" role="status">공지를 불러오는 중…</p>
    <p v-else-if="loadError" role="alert">{{ loadError }}</p>

    <form v-else class="card form" @submit.prevent="submit">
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
        <button type="button" @click="router.back()">취소</button>
        <button type="submit" class="pri" :disabled="!canSubmit">
          {{ editId === null ? "게시" : "저장" }}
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
.error,
[role="alert"] {
  color: var(--acc);
  font-size: 14px;
}
.end {
  justify-content: flex-end;
}
</style>
