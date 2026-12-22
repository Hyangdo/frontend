<script setup lang="ts">
import { ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const menu = [
  { to: { name: "home" }, label: "홈" },
  { to: { name: "ranking" }, label: "랭킹" },
  { to: { name: "course-maker" }, label: "길 만들기" },
  { to: { name: "board" }, label: "게시판" },
  { to: { name: "notice-list" }, label: "공지" },
];

// 처음 값은 index.html이 정해 둔 data-theme이다. 누르면 고른 값을 저장해 다음에도 유지한다.
const dark = ref(document.documentElement.dataset.theme === "dark");

function toggleTheme() {
  dark.value = !dark.value;
  const theme = dark.value ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("theme", theme);
}

async function logout() {
  await auth.logout();
  await router.push({ name: "home" });
}
</script>

<template>
  <header class="app-header">
    <div class="wrap bar">
      <RouterLink class="logo" :to="{ name: 'home' }">향도</RouterLink>

      <nav class="menu" aria-label="주 메뉴">
        <RouterLink v-for="item in menu" :key="item.label" :to="item.to">{{
          item.label
        }}</RouterLink>
      </nav>

      <div class="side">
        <button
          type="button"
          class="link"
          aria-label="다크 모드"
          :aria-pressed="dark"
          @click="toggleTheme"
        >
          {{ dark ? "☀️" : "🌙" }}
        </button>
        <template v-if="auth.isLoggedIn">
          <RouterLink :to="{ name: 'mypage' }">{{ auth.member?.nickname }}</RouterLink>
          <button type="button" class="link" @click="logout">로그아웃</button>
        </template>
        <template v-else>
          <RouterLink :to="{ name: 'login', query: { redirect: route.fullPath } }"
            >로그인</RouterLink
          >
          <RouterLink :to="{ name: 'signup' }">회원가입</RouterLink>
        </template>
      </div>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  background: var(--color-surface-inverse);
  color: var(--color-text-inverse);
}

.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 18px;
  min-height: 64px;
  padding-block: 8px;
}

.logo {
  font-family: var(--font-title);
  font-size: 30px;
}

a,
.link {
  color: inherit;
  text-decoration: none;
  white-space: nowrap;
}

.menu,
.side {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}

.side {
  margin-left: auto;
}

.menu a,
.side a,
.link {
  min-height: 40px;
  padding: 8px 12px;
  border: 0;
  border-radius: var(--radius-sm);
  background: none;
  box-shadow: none;
  font-weight: 500;
}

.menu a.router-link-active {
  background: color-mix(in srgb, currentColor 18%, transparent);
}

/* 좁은 화면: 로고와 회원 메뉴를 한 줄에, 주 메뉴는 아래 한 줄로 두고 넘치면 가로로 넘겨 본다 */
@media (max-width: 640px) {
  .bar {
    gap: 0 8px;
    min-height: 0;
    padding-block: 4px;
  }
  .side {
    flex-wrap: nowrap;
  }
  .side a {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .menu {
    order: 1;
    flex: 0 0 100%;
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .menu a {
    flex: none;
  }
}
</style>
