<script setup lang="ts">
import axios from "axios";
import { ref, watch } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { toApiError } from "@/api/http";
import { deleteNotice, getNotice, type NoticeDetail } from "@/api/notices";
import { useAuthStore } from "@/stores/auth";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const notice = ref<NoticeDetail>();
const error = ref("");
const notFound = ref(false);
const busy = ref(false);
const retry = ref(0);

watch(
  [() => route.params.id, retry],
  async ([param], _, cleanup) => {
    notice.value = undefined;
    error.value = "";
    notFound.value = false;
    if (typeof param !== "string" || !/^[1-9]\d*$/.test(param)) {
      notFound.value = true;
      return;
    }
    const controller = new AbortController();
    cleanup(() => controller.abort());
    try {
      const result = await getNotice(Number(param), controller.signal);
      if (!controller.signal.aborted) notice.value = result;
    } catch (e) {
      if (controller.signal.aborted) return;
      if (axios.isAxiosError(e) && e.response?.status === 404) notFound.value = true;
      else error.value = toApiError(e)?.message ?? "공지를 불러오지 못했습니다.";
    }
  },
  { immediate: true },
);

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
  <article class="wrap detail">
    <RouterLink :to="{ name: 'notice-list' }">← 공지 목록</RouterLink>

    <div v-if="notFound" class="state">
      <h1>찾을 수 없는 공지</h1>
      <p class="muted">지워졌거나 없는 공지입니다.</p>
    </div>
    <div v-else-if="!notice" class="state">
      <p v-if="!error" role="status">공지를 불러오는 중…</p>
      <template v-else>
        <p role="alert">{{ error }}</p>
        <button type="button" @click="retry++">다시 시도</button>
      </template>
    </div>

    <template v-else>
      <header>
        <h1>{{ notice.title }}</h1>
        <div class="row">
          <span class="muted">{{ notice.createdAt.slice(0, 10) }}</span>
          <div v-if="auth.isAdmin" class="row actions">
            <RouterLink class="btn" :to="{ name: 'notice-edit', params: { id: notice.noticeId } }"
              >수정</RouterLink
            >
            <button type="button" :disabled="busy" @click="remove">삭제</button>
          </div>
        </div>
        <p v-if="error" role="alert">{{ error }}</p>
      </header>
      <p class="content">{{ notice.content }}</p>
    </template>
  </article>
</template>

<style scoped>
.detail {
  max-width: 880px;
  padding-block: 32px 64px;
  overflow-wrap: anywhere;
}
.state {
  padding-block: 32px;
}
header {
  margin-block: 24px;
}
h1 {
  margin-block: 12px;
}
.actions {
  margin-left: auto;
}
.content {
  white-space: pre-wrap;
}
[role="alert"] {
  color: var(--acc);
}
</style>
