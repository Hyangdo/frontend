<script setup lang="ts">
import { computed, ref, watch } from "vue";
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

// 길이나 장소 추천 글에 달린 후기, 자유게시판 글에 달린 댓글. 누구나 읽고, 회원이 쓰고, 작성자와 운영자가 지운다.
const props = defineProps<{ target: CommentTarget; id: number }>();

const auth = useAuthStore();
const route = useRoute();

/** 화면에서 부르는 이름. 자유게시판 글에서는 댓글, 길과 장소 추천 글에서는 후기. */
const free = computed(() => props.target === "free-posts");
const noun = computed(() => (free.value ? "댓글" : "후기"));
/** 조사를 붙인 이름: ‘댓글을/후기를’, ‘댓글이/후기가’ */
const obj = computed(() => (free.value ? "댓글을" : "후기를"));
const subj = computed(() => (free.value ? "댓글이" : "후기가"));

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
    if (!signal?.aborted)
      loadError.value = toApiError(e)?.message ?? `${obj.value} 불러오지 못했습니다.`;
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
      fieldErrorMap(apiError)?.content ?? apiError?.message ?? `${obj.value} 남기지 못했습니다.`;
  } finally {
    saving.value = false;
  }
}

async function remove(comment: Comment) {
  if (!window.confirm(`이 ${obj.value} 삭제할까요?`)) return;
  error.value = "";
  try {
    await deleteComment(comment.commentId);
    comments.value = comments.value.filter((c) => c.commentId !== comment.commentId);
    total.value = Math.max(0, total.value - 1);
  } catch (e) {
    error.value = toApiError(e)?.message ?? `${obj.value} 삭제하지 못했습니다.`;
  }
}

const canDelete = (comment: Comment) =>
  auth.isLoggedIn && (auth.isAdmin || comment.author.memberId === auth.member?.memberId);
</script>

<template>
  <!-- 길·장소 상세: 홈의 구역과 같은 짜임. 먹선 아래 왼쪽에 제목과 수, 오른쪽에 쓰는 칸과 후기 목록.
       자유게시판 글: 글의 한 단을 그대로 이어받아, 먹선 아래 작은 제목과 쓰는 칸, 댓글 목록을 한 줄기로 쌓는다 -->
  <section class="comments" :class="free ? 'stacked' : 'section'" :aria-label="noun">
    <header class="lede">
      <h2>{{ noun }} <span class="count">{{ total }}</span></h2>
      <p v-if="!free">다녀온 이야기와 도움이 될 정보</p>
    </header>

    <div class="panel">
      <form v-if="auth.isLoggedIn" class="write" @submit.prevent="submit">
        <textarea
          v-model="content"
          name="comment"
          rows="3"
          maxlength="500"
          :aria-label="noun + ' 내용'"
          :placeholder="
            free
              ? '답이나 보태고 싶은 이야기를 남겨 주세요.'
              : '다녀온 이야기나 도움이 될 정보를 남겨 주세요.'
          "
          :disabled="saving"
        ></textarea>
        <div class="row">
          <span class="label">{{ content.length }} / 500</span>
          <button type="submit" class="main" :disabled="saving || !content.trim()">
            {{ noun }} 남기기
          </button>
        </div>
      </form>
      <p v-else class="muted">
        {{ obj }} 남기려면
        <RouterLink :to="{ name: 'login', query: { redirect: route.fullPath } }">로그인</RouterLink
        >해 주세요.
      </p>
      <p v-if="error" role="alert">{{ error }}</p>

      <ul v-if="comments.length">
        <li v-for="comment in comments" :key="comment.commentId">
          <div class="row">
            <strong>{{ comment.author.nickname }}</strong>
            <span class="label">{{ comment.createdAt.slice(0, 10).replaceAll("-", ".") }}</span>
            <button
              v-if="canDelete(comment)"
              type="button"
              class="danger delete"
              @click="remove(comment)"
            >
              삭제
            </button>
          </div>
          <p>{{ comment.content }}</p>
        </li>
      </ul>
      <p v-else-if="!loading && !loadError" class="muted">
        아직 {{ subj }} 없습니다. 첫 {{ obj }} 남겨 보세요.
      </p>

      <p v-if="loadError" role="alert">{{ loadError }}</p>
      <p v-if="loading" class="muted" role="status">{{ obj }} 불러오는 중…</p>
      <div v-else-if="comments.length < total">
        <button type="button" @click="load(page + 1)">{{ noun }} 더 보기</button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.comments {
  margin-top: var(--space-section);
  margin-bottom: 0;
}
/* 한 단으로 쌓는 모양(자유게시판 글) */
.stacked {
  display: grid;
  gap: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--color-rule);
}
.stacked h2 {
  font-size: var(--text-xl);
}
.stacked .panel {
  max-width: none;
}
h2,
p {
  margin: 0;
}
/* 후기 수는 제목 옆에 작은 고정폭으로 */
.count {
  color: var(--color-text-muted);
  font: 500 var(--text-md) / 1 var(--font-mono);
  letter-spacing: 0;
}
.panel {
  display: grid;
  gap: 16px;
  max-width: 48rem;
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
/* 후기는 카드 없이 얇은 선으로 나눈다 */
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  padding: 14px 0;
  border-top: 1px solid var(--color-border);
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
}
</style>
