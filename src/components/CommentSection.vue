<script setup lang="ts">
import { ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import {
  createComment,
  deleteComment,
  listComments,
  type Comment,
  type CommentTarget,
} from "@/api/comments";
import { fieldErrorMap, toApiError } from "@/api/http";
import { useAuthStore } from "@/stores/auth";

// 길이나 장소 추천 글에 달린 후기. 누구나 읽고, 회원이 쓰고, 작성자와 운영자가 지운다.
const props = defineProps<{ target: CommentTarget; id: number }>();

const auth = useAuthStore();
const route = useRoute();

const comments = ref<Comment[]>([]);
const total = ref(0);
const page = ref(1);
const loading = ref(false);
const loadError = ref("");

const content = ref("");
const saving = ref(false);
const error = ref("");

/** 한 쪽을 받아 목록 뒤에 붙인다. 첫 쪽이면 목록을 새로 채운다. */
async function load(next: number, signal?: AbortSignal) {
  loading.value = true;
  loadError.value = "";
  try {
    const result = await listComments(props.target, props.id, { page: next }, signal);
    if (signal?.aborted) return;
    comments.value = next === 1 ? result.items : [...comments.value, ...result.items];
    total.value = result.totalCount;
    page.value = next;
  } catch (e) {
    if (!signal?.aborted) loadError.value = toApiError(e)?.message ?? "후기를 불러오지 못했습니다.";
  } finally {
    if (!signal?.aborted) loading.value = false;
  }
}

watch(
  () => [props.target, props.id],
  (_value, _old, cleanup) => {
    const controller = new AbortController();
    cleanup(() => controller.abort());
    comments.value = [];
    total.value = 0;
    void load(1, controller.signal);
  },
  { immediate: true },
);

async function submit() {
  const text = content.value.trim();
  if (!text || saving.value) return;
  saving.value = true;
  error.value = "";
  try {
    await createComment(props.target, props.id, text);
    content.value = "";
    // 새 후기가 맨 위에 오도록 첫 쪽부터 다시 받는다.
    await load(1);
  } catch (e) {
    const apiError = toApiError(e);
    error.value =
      fieldErrorMap(apiError)?.content ?? apiError?.message ?? "후기를 남기지 못했습니다.";
  } finally {
    saving.value = false;
  }
}

async function remove(comment: Comment) {
  if (!window.confirm("이 후기를 삭제할까요?")) return;
  error.value = "";
  try {
    await deleteComment(comment.commentId);
    comments.value = comments.value.filter((c) => c.commentId !== comment.commentId);
    total.value = Math.max(0, total.value - 1);
  } catch (e) {
    error.value = toApiError(e)?.message ?? "후기를 삭제하지 못했습니다.";
  }
}

const canDelete = (comment: Comment) =>
  auth.isLoggedIn && (auth.isAdmin || comment.author.memberId === auth.member?.memberId);
</script>

<template>
  <section class="comments" aria-label="후기">
    <h2>후기 <span class="muted">{{ total }}</span></h2>

    <form v-if="auth.isLoggedIn" class="write" @submit.prevent="submit">
      <textarea
        v-model="content"
        name="comment"
        rows="3"
        maxlength="500"
        aria-label="후기 내용"
        placeholder="다녀온 이야기나 도움이 될 정보를 남겨 주세요."
        :disabled="saving"
      ></textarea>
      <div class="row">
        <span class="muted">{{ content.length }} / 500</span>
        <button type="submit" class="pri" :disabled="saving || !content.trim()">후기 남기기</button>
      </div>
    </form>
    <p v-else class="muted">
      후기를 남기려면
      <RouterLink :to="{ name: 'login', query: { redirect: route.fullPath } }">로그인</RouterLink>해
      주세요.
    </p>
    <p v-if="error" role="alert">{{ error }}</p>

    <ul v-if="comments.length">
      <li v-for="comment in comments" :key="comment.commentId" class="card">
        <div class="row">
          <strong>{{ comment.author.nickname }}</strong>
          <span class="muted">{{ comment.createdAt.slice(0, 10) }}</span>
          <button v-if="canDelete(comment)" type="button" class="delete" @click="remove(comment)">
            삭제
          </button>
        </div>
        <p>{{ comment.content }}</p>
      </li>
    </ul>
    <p v-else-if="!loading && !loadError" class="muted">
      아직 후기가 없습니다. 첫 후기를 남겨 보세요.
    </p>

    <p v-if="loadError" role="alert">{{ loadError }}</p>
    <p v-if="loading" class="muted" role="status">후기를 불러오는 중…</p>
    <button v-else-if="comments.length < total" type="button" @click="load(page + 1)">
      후기 더 보기
    </button>
  </section>
</template>

<style scoped>
.comments {
  display: grid;
  gap: 12px;
  margin-top: 40px;
}
h2,
p {
  margin: 0;
}
.write {
  display: grid;
  gap: 8px;
}
.write .row {
  justify-content: space-between;
}
textarea {
  resize: vertical;
}
ul {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
li p {
  margin-top: 6px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.delete {
  min-height: 0;
  margin-left: auto;
  padding: 4px 10px;
  font-size: var(--text-sm);
}
</style>
