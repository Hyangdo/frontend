<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import logoUrl from "@/assets/logo.svg";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

// '길 만들기'는 넓은 화면에서 오른쪽의 버튼으로 따로 빼고, 좁은 화면에서만 메뉴 줄에 둔다.
const menu = [
  { to: { name: "ranking" }, label: "랭킹" },
  { to: { name: "course-maker" }, label: "길 만들기", narrowOnly: true },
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
        <RouterLink
          v-for="item in menu"
          :key="item.label"
          :class="{ 'narrow-only': item.narrowOnly }"
          :to="item.to"
          >{{ item.label }}</RouterLink
        >
      </nav>

      <div class="side">
        <!-- 서비스의 대표 동작. 홈의 링크 버튼과 같은 먹선 네모 -->
        <RouterLink class="make" :to="{ name: 'course-maker' }"
          >길 만들기 <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg
        ></RouterLink>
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
/* 홈 히어로와 같은 종이 위에 둔다: 한지 바탕, 화면 끝까지 16px 여백 */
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

/* 간격 규칙: 양 끝은 화면 끝에서 16px, 메뉴 글자 사이는 32px(양쪽 여백 16px씩),
   로고와 첫 메뉴 사이는 그보다 넓은 48px */
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 32px;
  min-height: 72px;
  padding: 8px 16px;
}

.logo {
  display: flex;
  align-items: center;
  gap: 10px;
  /* 히어로 제목과 같은 명조 */
  font-family: var(--font-display);
  font-size: 30px;
  font-weight: 700;
  letter-spacing: -0.02em;
  /* 명조가 아래로 앉는 만큼 올려, 로고와 메뉴 글자의 가운데가 한 줄에 오게 한다 */
  translate: 0 -2px;
}
.logo img {
  /* 심볼 네모(파일의 3/4)가 글자 '향도'의 높이와 같아지는 크기 */
  width: 36px;
  height: 36px;
  /* 명조 글자는 줄 가운데보다 아래에 앉아, 심볼을 그만큼 내려 위아래 끝을 맞춘다 */
  translate: 0 2px;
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
  margin-right: -16px;
  margin-left: auto;
}

.menu a,
.side a:not(.make),
.link {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 8px 16px;
  border: 0;
  border-radius: 0;
  background: none;
  box-shadow: none;
  color: var(--color-text-secondary);
  font: 500 var(--text-md) / 1.5 var(--font-body);
  letter-spacing: -0.01em;
  transition: color 0.3s ease;
}

.menu a:hover,
.side a:not(.make):hover,
.link:hover,
.menu a.router-link-active {
  color: var(--color-text);
}
.menu a.router-link-active {
  font-weight: 700;
}
.narrow-only {
  display: none !important;
}

/* 길 만들기: 1px 먹선 테두리의 각진 네모. 가리키거나 길 만들기 화면에 있으면 먹으로 채운다 */
.make {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-right: 16px;
  padding: 9px 12px 9px 14px;
  border: 1px solid var(--color-text);
  color: var(--color-text);
  font:
    500 var(--text-xs) / 1.4 ui-monospace,
    "SF Mono",
    Menlo,
    Consolas,
    monospace;
  letter-spacing: 0.06em;
  transition:
    background 0.25s ease,
    color 0.25s ease;
}
.make:hover,
.make.router-link-active {
  background: var(--color-text);
  color: var(--color-bg);
}
.make svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
}

/* 좁은 화면: 로고와 회원 메뉴를 한 줄에, 주 메뉴는 아래 한 줄로 두고 넘치면 가로로 넘겨 본다.
   길 만들기 버튼은 자리가 없어 빼고 메뉴 줄에 둔다 */
@media (max-width: 640px) {
  .bar {
    gap: 0 8px;
    min-height: 0;
    padding-block: 4px;
  }
  .logo {
    gap: 8px;
    font-size: 24px;
    translate: 0 -1.6px;
  }
  .logo img {
    width: 29px;
    height: 29px;
    translate: 0 1.6px;
  }
  .make {
    display: none;
  }
  .narrow-only {
    display: inline-flex !important;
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
    flex: 0 0 calc(100% + 32px);
    margin-inline: -16px;
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .menu a {
    flex: none;
  }
}
</style>
