<script setup lang="ts">
import { ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { toApiError } from "@/api/http";
import { deleteNotice, getNotice } from "@/api/notices";
import { useResource } from "@/composables/useResource";
import { useAuthStore } from "@/stores/auth";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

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
    await router.replace({ name: "notice-list" });
  } catch (e) {
    error.value = toApiError(e)?.message ?? "삭제하지 못했습니다. 다시 시도해 주세요.";
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <!-- 먹선 아래 종이 한 장. 홈 사진 더미의 종이를 깔고 그 위에 공지를 적는다 -->
  <article class="detail">
    <div v-if="notFound" class="state">
      <h1>찾을 수 없는 공지</h1>
      <p class="muted">지워졌거나 없는 공지입니다.</p>
    </div>
    <div v-else-if="!notice" class="state">
      <p v-if="!error" role="status">공지를 불러오는 중…</p>
      <template v-else>
        <p role="alert">{{ error }}</p>
        <button type="button" @click="reload()">다시 시도</button>
      </template>
    </div>
    <div v-else class="sheet">
      <span class="label">공지</span>
      <h1>{{ notice.title }}</h1>
      <p class="content">{{ notice.content }}</p>
      <p class="sign">
        <span class="label">{{ notice.createdAt.slice(0, 10).replaceAll("-", ".") }}</span>
        향도 드림
      </p>
    </div>

    <div class="row actions">
      <RouterLink class="btn" :to="{ name: 'notice-list' }">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg>
        공지 목록</RouterLink
      >
      <template v-if="notice && auth.isAdmin">
        <RouterLink class="btn" :to="{ name: 'notice-edit', params: { id: notice.noticeId } }"
          >수정</RouterLink
        >
        <button type="button" class="danger" :disabled="busy" @click="remove">삭제</button>
      </template>
    </div>
    <p v-if="notice && error" role="alert">{{ error }}</p>
  </article>
</template>

<style scoped>
/* 다른 화면의 구역처럼 상단바 바로 아래 먹선에서 시작한다 */
.detail {
  display: grid;
  justify-items: center;
  gap: 28px;
  margin: 0 16px 64px;
  padding-top: 56px;
  border-top: 1px solid var(--color-rule);
}
.state {
  display: grid;
  justify-items: center;
  gap: 8px;
}
/* 종이: 사진 더미와 같은 결과 그림자. 손으로 붙인 듯 살짝 기울인다 */
.sheet {
  display: grid;
  gap: 18px;
  width: min(100%, 42rem);
  padding: clamp(28px, 5vw, 64px);
  background: var(--grain), var(--color-surface);
  box-shadow:
    0 1px 2px rgb(28 28 30 / 18%),
    0 16px 30px rgb(28 28 30 / 14%);
  transform: rotate(-0.6deg);
  overflow-wrap: anywhere;
  word-break: keep-all;
}
h1 {
  margin: 0;
}
.sheet h1 {
  font-size: var(--text-2xl);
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
p {
  margin: 0;
}
.actions {
  justify-content: center;
}
/* 앞에 아이콘이 붙은 버튼은 앞쪽 여백을 줄인다 */
.actions .btn:has(> .icon:first-child) {
  padding-left: 12px;
}
</style>
