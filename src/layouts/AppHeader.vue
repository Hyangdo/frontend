<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import logoUrl from "@/assets/logo.svg";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const menu = [
  { to: { name: "ranking" }, label: "랭킹" },
  { to: { name: "course-maker" }, label: "길 만들기" },
  { to: { name: "board" }, label: "게시판" },
  { to: { name: "notice-list" }, label: "공지" },
];

// 상단바는 화면 위에 붙어 있다. 높이를 --header-height로 알려, 따라 붙는 요소가 그 아래에 붙게 한다.
// 좁은 화면에서는 두 줄이 되므로 재서 쓴다.
const header = ref<HTMLElement>();
let observer: ResizeObserver | undefined;
onMounted(() => {
  observer = new ResizeObserver(([entry]) =>
    document.documentElement.style.setProperty(
      "--header-height",
      `${entry!.target.getBoundingClientRect().height}px`,
    ),
  );
  observer.observe(header.value!);
});
onBeforeUnmount(() => observer?.disconnect());

async function logout() {
  await auth.logout();
  await router.push({ name: "home" });
}
</script>

<template>
  <header ref="header" class="app-header">
    <div class="bar">
      <RouterLink class="logo" :to="{ name: 'home' }"><img :src="logoUrl" alt="" />향도</RouterLink>

      <nav class="menu" aria-label="주 메뉴">
        <RouterLink v-for="item in menu" :key="item.label" :to="item.to">{{
          item.label
        }}</RouterLink>
      </nav>

      <div class="side">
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
/* 홈 히어로와 같은 종이 위에 둔다: 한지 바탕, 화면 끝까지 16px 여백, 고정폭 라벨 */
.app-header {
  position: sticky;
  top: 0;
  /* 지도와 사진 더미보다 위 */
  z-index: 10;
  /* 반투명한 한지. 밑으로 지나가는 내용이 흐릿하게 비친다(Vue Bits 상단바 참고) */
  background: color-mix(in srgb, var(--color-bg) 58%, transparent);
  backdrop-filter: blur(16px) saturate(1.3);
  color: var(--color-text);
}

/* 간격 규칙: 양 끝 글자는 히어로 라벨처럼 화면 끝에서 16px, 메뉴 글자 사이는 28px(양쪽 여백 14px씩),
   로고와 첫 메뉴 사이는 그보다 넓은 40px */
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 26px;
  min-height: 56px;
  padding: 8px 16px;
}

.logo {
  display: flex;
  align-items: center;
  gap: 8px;
  /* 히어로 제목과 같은 명조 */
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 700;
  letter-spacing: -0.02em;
  /* 명조가 아래로 앉는 만큼 올려, 로고와 메뉴 글자의 가운데가 한 줄에 오게 한다 */
  translate: 0 -1.6px;
}
.logo img {
  /* 심볼 네모(파일의 3/4)가 글자 '향도'의 높이와 같아지는 크기 */
  width: 29px;
  height: 29px;
  /* 명조 글자는 줄 가운데보다 아래에 앉아, 심볼을 그만큼 내려 위아래 끝을 맞춘다 */
  translate: 0 1.6px;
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
}

.side {
  margin-right: -14px;
  margin-left: auto;
}

.menu a,
.side a,
.link {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 8px 14px;
  border: 0;
  border-radius: 0;
  background: none;
  box-shadow: none;
  color: var(--color-text-secondary);
  font:
    500 12px/1.5 ui-monospace,
    "SF Mono",
    Menlo,
    Consolas,
    monospace;
  /* 고정폭 글꼴의 넓은 띄어쓰기를 줄여 '길 만들기'가 한 덩어리로 읽히게 한다 */
  letter-spacing: 0.04em;
  word-spacing: -0.3em;
  transition: color 0.3s ease;
}

.menu a {
  position: relative;
}

.menu a:hover,
.side a:hover,
.link:hover,
.menu a.router-link-active {
  color: var(--color-text);
}

/* 히어로의 [ 라벨 ]처럼, 지금 메뉴와 가리킨 메뉴에만 괄호가 안쪽으로 모여든다 */
.menu a::before,
.menu a::after {
  position: absolute;
  opacity: 0;
  transition:
    opacity 0.3s ease,
    transform 0.3s cubic-bezier(0.23, 1, 0.32, 1);
}
.menu a::before {
  left: 2px;
  content: "[";
  transform: translateX(-6px);
}
.menu a::after {
  right: 2px;
  content: "]";
  transform: translateX(6px);
}
.menu a:hover::before,
.menu a:hover::after,
.menu a.router-link-active::before,
.menu a.router-link-active::after {
  opacity: 1;
  transform: none;
}
.menu a.router-link-active::before,
.menu a.router-link-active::after {
  color: var(--color-text-brand);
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
    /* 메뉴 글자를 로고와 같은 왼쪽 16px 선에 맞춘다 */
    flex: 0 0 calc(100% + 28px);
    margin-inline: -14px;
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .menu a {
    flex: none;
  }
}
</style>
