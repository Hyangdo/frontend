<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { fieldErrorMap, toApiError } from "@/api/http";
import { useResource } from "@/composables/useResource";
import { createNotice, getNotice, updateNotice } from "@/api/notices";

const route = useRoute();
const router = useRouter();

const editId = computed(() =>
  typeof route.params.id === "string" ? Number(route.params.id) : null,
);

const title = ref("");
const content = ref("");

const saving = ref(false);
const error = ref("");
const fieldErrors = ref<Record<string, string>>({});

const canSubmit = computed(
  () => !saving.value && title.value.trim() !== "" && content.value.trim() !== "",
);

// 수정 화면은 기존 값을 채운다. 운영자 확인은 라우터 가드가 한다.
const {
  loading,
  error: loadFailed,
  notFound,
} = useResource(() => route.params.id, getNotice, {
  fallback: "공지를 불러오지 못했습니다.",
  onLoaded: (notice) => {
    title.value = notice.title;
    content.value = notice.content;
  },
});
const loadError = computed(() => (notFound.value ? "찾을 수 없는 공지입니다." : loadFailed.value));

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
  <!-- 읽는 화면(공지 팝업)과 같은 종이 한 장 위에 쓴다. 가운데 한 단에 뒤로 가는 첫 줄, 종이, 그 아래 취소와 게시 -->
  <div class="notice-form">
    <div class="column">
      <div class="crumbs">
        <button type="button" class="back" @click="router.back()">
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="m14 6-6 6 6 6" />
          </svg>
          <span class="sr-only">뒤로</span>
        </button>
        <RouterLink class="label" :to="{ name: 'notice-list' }">공지</RouterLink>
        <h1 class="label">· {{ editId === null ? "공지 쓰기" : "공지 수정" }}</h1>
      </div>

      <p v-if="loading" role="status">공지를 불러오는 중…</p>
      <p v-else-if="loadError" role="alert">{{ loadError }}</p>

      <form v-else @submit.prevent="submit">
        <div class="sheet">
          <span class="label">공지</span>
          <input
            v-model="title"
            class="pen title"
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
            rows="8"
            aria-label="본문"
            placeholder="알릴 내용을 적어 주세요."
            required
          ></textarea>
          <p v-if="fieldErrors.content" class="error">{{ fieldErrors.content }}</p>

          <!-- 맺음: 읽는 화면과 같은 자리 -->
          <p class="sign">
            <span v-if="editId === null" class="label">게시하면 오늘 날짜가 적힙니다</span>
            <span class="from">향도 드림</span>
          </p>
        </div>

        <p v-if="error" class="error" role="alert">{{ error }}</p>

        <div class="row end">
          <button type="button" class="quiet" @click="router.back()">취소</button>
          <button type="submit" class="main" :disabled="!canSubmit">
            {{ editId === null ? "게시" : "저장" }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
/* 다른 화면의 구역처럼 상단바 바로 아래 먹선에서 시작한다 */
.notice-form {
  margin: 0 16px 64px;
  padding-top: 12px;
  border-top: 1px solid var(--color-rule);
}
/* 가운데 한 단: 첫 줄과 종이의 왼쪽 선을 맞춘다 */
.column {
  display: grid;
  gap: 24px;
  width: min(100%, 42rem);
  margin: 28px auto 0;
}
/* 화면 이름은 첫 줄의 라벨로 적는다 */
h1,
p {
  margin: 0;
}
form {
  display: grid;
  gap: 24px;
}
/* 종이: 공지 팝업과 같은 결, 그림자, 기울기 */
.sheet {
  display: grid;
  gap: 14px;
  padding: clamp(28px, 5vw, 64px);
  padding-top: clamp(20px, 3.5vw, 44px);
  background: var(--grain), var(--color-surface);
  box-shadow:
    0 1px 2px rgb(28 28 30 / 22%),
    0 16px 30px rgb(28 28 30 / 22%);
  transform: rotate(-0.6deg);
}
/* 제목: 읽는 화면의 제목 크기. 아래 먹선이 곧 제목과 본문을 나누는 선이다 */
.title {
  padding: 4px 0 18px;
  font-family: var(--font-display);
  font-size: var(--text-2xl);
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.2;
}
/* 본문: 틀과 밑줄 없이 종이에 바로 쓴다 */
textarea.pen {
  min-height: 10em;
  word-break: keep-all;
  padding: 4px 0;
  border-bottom: 0;
  line-height: 1.85;
}
textarea.pen:focus-visible {
  box-shadow: none;
}
.sign {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-top: 14px;
  font-family: var(--font-display);
  font-weight: 700;
}
.sign .label {
  color: var(--color-text-muted);
}
.from {
  margin-left: auto;
}
.end {
  justify-content: flex-end;
}
</style>
