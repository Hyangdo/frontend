<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { deleteFreePost, getFreePost } from "@/api/freePosts";
import CommentSection from "@/components/CommentSection.vue";
import { useResource } from "@/composables/useResource";
import { toApiError } from "@/api/http";
import { SIDO } from "@/constants/sido";
import { useAuthStore } from "@/stores/auth";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const busy = ref(false);
const {
  data: post,
  error,
  notFound,
  reload,
} = useResource(() => route.params.id, getFreePost, { fallback: "글을 불러오지 못했습니다." });

const owner = computed(
  () => auth.isLoggedIn && post.value?.author.memberId === auth.member?.memberId,
);
const canDelete = computed(() => owner.value || auth.isAdmin);
const day = (dateTime: string) => dateTime.slice(0, 10).replaceAll("-", ".");

/** 뒤로: 앱 안에서 들어왔으면 직전 화면으로, 주소로 바로 들어왔으면 자유게시판으로. */
function back() {
  if (window.history.state?.back) router.back();
  else void router.push({ name: "board", query: { tab: "free" } });
}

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
  <!-- 글과 댓글뿐인 화면이라 가운데 한 단으로 읽힌다. 뒤로와 도구도 그 단의 첫 줄에 두어, 제목·먹선·본문·댓글과 한 줄기가 된다 -->
  <div class="free-post">
    <div class="column">
      <div class="acts">
        <div class="crumbs">
          <button type="button" class="back" @click="back">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m14 6-6 6 6 6" />
            </svg>
            <span class="sr-only">뒤로</span>
          </button>
          <RouterLink class="label" :to="{ name: 'board', query: { tab: 'free' } }"
            >자유게시판</RouterLink
          >
          <span v-if="post" class="label">· {{ SIDO[post.sidoCode] }}</span>
        </div>
        <!-- 작성자와 운영자의 도구: 아이콘만 든 붙은 먹선 네모 -->
        <div v-if="post && canDelete" class="tools">
          <RouterLink
            v-if="owner"
            class="btn tool"
            title="수정"
            :to="{ name: 'free-post-edit', params: { id: post.freePostId } }"
          >
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
            </svg>
            <span class="sr-only">수정</span>
          </RouterLink>
          <button type="button" class="tool del" title="삭제" :disabled="busy" @click="remove">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10 11v5M14 11v5" />
            </svg>
            <span class="sr-only">삭제</span>
          </button>
        </div>
      </div>

      <div v-if="notFound" class="state">
        <h1>찾을 수 없는 글</h1>
        <p class="muted">지워졌거나 없는 글입니다.</p>
      </div>
      <div v-else-if="!post" class="state">
        <p v-if="!error" role="status">글을 불러오는 중…</p>
        <template v-else>
          <p role="alert">{{ error }}</p>
          <div><button type="button" @click="reload()">다시 시도</button></div>
        </template>
      </div>
      <template v-else>
        <article>
          <header>
            <h1>{{ post.title }}</h1>
            <p class="label">{{ post.author.nickname }} · {{ day(post.createdAt) }}</p>
          </header>
          <p class="content">{{ post.content }}</p>
          <p v-if="error" role="alert">{{ error }}</p>
        </article>
        <CommentSection target="free-posts" :id="post.freePostId" />
      </template>
    </div>
  </div>
</template>

<style scoped>
/* 다른 화면의 구역처럼 상단바 바로 아래 먹선에서 시작한다 */
.free-post {
  margin: 0 16px 64px;
  padding-top: 12px;
  border-top: 1px solid var(--color-rule);
}
/* 읽는 단: 한 줄이 너무 길어지지 않는 폭으로 가운데에 */
.column {
  display: grid;
  gap: 14px;
  width: min(100%, 44rem);
  margin: 28px auto 0;
  overflow-wrap: anywhere;
  word-break: keep-all;
}
.state {
  display: grid;
  gap: 8px;
}
h1,
p {
  margin: 0;
}
article {
  display: grid;
  gap: 24px;
}
/* 글의 머리: 제목과 글쓴이 줄. 아래를 먹선으로 닫는다 */
header {
  display: grid;
  gap: 10px;
  padding-bottom: 24px;
  border-bottom: 1px solid var(--color-rule);
}
header p.label {
  color: var(--color-text-secondary);
  white-space: normal;
}
/* 본문: 댓글과 같은 본문 크기. 줄 사이만 조금 넉넉하게 */
.content {
  /* 본문이 짧아도 댓글이 바짝 붙지 않게 한다 */
  min-height: 5em;
  line-height: 1.8;
  white-space: pre-wrap;
}
@media (max-width: 800px) {
  .column {
    margin-top: 8px;
  }
}
</style>
