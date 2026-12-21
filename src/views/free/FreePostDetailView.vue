<script setup lang="ts">
import axios from "axios";
import { computed, ref, watch } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { deleteFreePost, getFreePost, type FreePostDetail } from "@/api/freePosts";
import { toApiError } from "@/api/http";
import { SIDO } from "@/constants/sido";
import { useAuthStore } from "@/stores/auth";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const post = ref<FreePostDetail>();
const error = ref("");
const notFound = ref(false);
const busy = ref(false);
const retry = ref(0);

const owner = computed(
  () => auth.isLoggedIn && post.value?.author.memberId === auth.member?.memberId,
);
const canDelete = computed(() => owner.value || auth.isAdmin);

watch(
  [() => route.params.id, retry],
  async ([param], _, cleanup) => {
    post.value = undefined;
    error.value = "";
    notFound.value = false;
    if (typeof param !== "string" || !/^[1-9]\d*$/.test(param)) {
      notFound.value = true;
      return;
    }
    const controller = new AbortController();
    cleanup(() => controller.abort());
    try {
      const result = await getFreePost(Number(param), controller.signal);
      if (!controller.signal.aborted) post.value = result;
    } catch (e) {
      if (controller.signal.aborted) return;
      if (axios.isAxiosError(e) && e.response?.status === 404) notFound.value = true;
      else error.value = toApiError(e)?.message ?? "글을 불러오지 못했습니다.";
    }
  },
  { immediate: true },
);

async function remove() {
  const current = post.value;
  if (!current || busy.value) return;
  if (!window.confirm("이 글을 삭제할까요? 삭제한 글은 복구할 수 없습니다.")) return;
  busy.value = true;
  error.value = "";
  try {
    await deleteFreePost(current.freePostId);
    await router.replace({ name: "board", query: { tab: "free" } });
  } catch (e) {
    error.value = toApiError(e)?.message ?? "삭제하지 못했습니다. 다시 시도해 주세요.";
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <article class="wrap detail">
    <RouterLink :to="{ name: 'board', query: { tab: 'free' } }">← 자유게시판 목록</RouterLink>

    <div v-if="notFound" class="state">
      <h1>찾을 수 없는 글</h1>
      <p class="muted">지워졌거나 없는 글입니다.</p>
    </div>
    <div v-else-if="!post" class="state">
      <p v-if="!error" role="status">글을 불러오는 중…</p>
      <template v-else>
        <p role="alert">{{ error }}</p>
        <button type="button" @click="retry++">다시 시도</button>
      </template>
    </div>

    <template v-else>
      <header>
        <span class="chip">{{ SIDO[post.sidoCode] }}</span>
        <h1>{{ post.title }}</h1>
        <div class="row">
          <span class="muted">{{ post.author.nickname }} · {{ post.createdAt.slice(0, 10) }}</span>
          <div class="row actions">
            <RouterLink
              v-if="owner"
              class="btn"
              :to="{ name: 'free-post-edit', params: { id: post.freePostId } }"
              >수정</RouterLink
            >
            <button v-if="canDelete" type="button" :disabled="busy" @click="remove">삭제</button>
          </div>
        </div>
        <p v-if="error" role="alert">{{ error }}</p>
      </header>
      <p class="content">{{ post.content }}</p>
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
