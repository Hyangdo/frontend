<script setup lang="ts">
import { onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { toApiError } from "@/api/http";
import { deleteNotice, getNotice } from "@/api/notices";
import { useResource } from "@/composables/useResource";
import { useAuthStore } from "@/stores/auth";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

// 목록 위에 뜨는 팝업. <dialog>가 초점을 가두고 Esc로 닫히게 해 준다.
const dialog = ref<HTMLDialogElement>();
onMounted(() => dialog.value?.showModal?.());
/** 닫으면 목록으로 돌아간다. 목록에서 열었으면 뒤로 가고, 주소로 바로 들어왔으면 목록으로 바꾼다. */
function close() {
  const list = { name: "notice-list", query: route.query };
  const back = window.history.state?.back;
  if (typeof back === "string" && router.resolve(back).name === "notice-list") router.back();
  else void router.replace(list);
}

const busy = ref(false);
const {
  data: notice,
  error,
  notFound,
  reload,
} = useResource(() => route.params.id, getNotice, { fallback: "공지를 불러오지 못했습니다." });

async function remove() {
  const current = notice.value;
  if (!current || busy.value) return;
  if (!window.confirm("이 공지를 삭제할까요? 삭제한 공지는 복구할 수 없습니다.")) return;
  busy.value = true;
  error.value = "";
  try {
    await deleteNotice(current.noticeId);
    await router.replace({ name: "notice-list", query: route.query });
  } catch (e) {
    error.value = toApiError(e)?.message ?? "삭제하지 못했습니다. 다시 시도해 주세요.";
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <!-- 홈 사진 더미의 종이 한 장을 목록 위에 띄우고 그 위에 공지를 적는다. 바깥을 누르거나 Esc로 닫는다 -->
  <dialog
    ref="dialog"
    class="notice"
    aria-labelledby="notice-title"
    @cancel.prevent="close"
    @click.self="close"
  >
    <article class="sheet">
      <header>
        <span class="label">공지</span>
        <button type="button" class="quiet shut" aria-label="닫기" @click="close">
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </header>

      <template v-if="notFound">
        <h1 id="notice-title">찾을 수 없는 공지</h1>
        <p class="muted">지워졌거나 없는 공지입니다.</p>
      </template>
      <template v-else-if="!notice">
        <p v-if="!error" role="status">공지를 불러오는 중…</p>
        <template v-else>
          <p role="alert">{{ error }}</p>
          <div><button type="button" @click="reload()">다시 시도</button></div>
        </template>
      </template>
      <template v-else>
        <h1 id="notice-title">{{ notice.title }}</h1>
        <p class="content">{{ notice.content }}</p>
        <p class="sign">
          <span class="label">{{ notice.createdAt.slice(0, 10).replaceAll("-", ".") }}</span>
          향도 드림
        </p>
        <div v-if="auth.isAdmin" class="row actions">
          <RouterLink class="btn" :to="{ name: 'notice-edit', params: { id: notice.noticeId } }"
            >수정</RouterLink
          >
          <button type="button" class="danger" :disabled="busy" @click="remove">삭제</button>
        </div>
        <p v-if="error" role="alert">{{ error }}</p>
      </template>
    </article>
  </dialog>
</template>

<style scoped>
/* 팝업은 화면 전체를 덮고, 긴 공지는 팝업 안에서 스크롤한다 */
.notice {
  width: 100%;
  max-width: none;
  height: 100%;
  max-height: none;
  margin: 0;
  padding: clamp(24px, 8vh, 96px) 16px;
  border: 0;
  background: none;
  color: inherit;
  overflow-y: auto;
}
/* 종이는 화면 가운데에. 화면보다 길면 위에서부터 보인다 */
.notice[open] {
  display: grid;
  align-items: safe center;
}
.notice::backdrop {
  background: var(--color-overlay);
  animation: dim 0.3s ease;
}
/* 팝업이 떠 있는 동안 뒤의 목록은 스크롤되지 않는다 */
:global(html:has(dialog.notice[open])) {
  overflow: hidden;
}
/* 종이: 사진 더미와 같은 결과 그림자. 손으로 붙인 듯 살짝 기울이고, 사진처럼 위에서 떨어져 놓인다 */
.sheet {
  display: grid;
  gap: 18px;
  width: min(100%, 42rem);
  margin-inline: auto;
  padding: clamp(28px, 5vw, 64px);
  padding-top: clamp(20px, 3.5vw, 44px);
  background: var(--grain), var(--color-surface);
  box-shadow:
    0 1px 2px rgb(28 28 30 / 22%),
    0 16px 30px rgb(28 28 30 / 26%);
  transform: rotate(-0.6deg);
  overflow-wrap: anywhere;
  word-break: keep-all;
  animation: drop 0.5s cubic-bezier(0.34, 1.4, 0.64, 1);
}
@keyframes drop {
  from {
    opacity: 0;
    transform: translateY(-36px) rotate(3deg);
  }
}
@keyframes dim {
  from {
    opacity: 0;
  }
}
header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
/* 닫기: 종이 오른쪽 위 모서리 */
.shut {
  width: 32px;
  height: 32px;
  min-height: 0;
  margin-right: -8px;
  padding: 0;
}
h1 {
  margin: 0;
  font-size: var(--text-2xl);
}
p {
  margin: 0;
}
.content {
  padding-top: 18px;
  border-top: 1px solid var(--color-rule);
  line-height: 1.85;
  white-space: pre-wrap;
}
/* 맺음: 왼쪽에 게시일, 오른쪽에 보낸 이 */
.sign {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-top: 28px;
  font-family: var(--font-display);
  font-weight: 700;
}
/* 운영자 동작은 맺음 아래 얇은 선으로 나눈다 */
.actions {
  justify-content: flex-end;
  padding-top: 18px;
  border-top: 1px solid var(--color-border);
}
</style>
