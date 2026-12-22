<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import logoUrl from "@/assets/logo.svg";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

// '나만의 길 만들기'는 넓은 화면에서 오른쪽의 버튼으로 따로 빼고, 좁은 화면에서만 메뉴 줄에 둔다.
const menu = [
  { to: { name: "ranking" }, label: "랭킹" },
  { to: { name: "course-maker" }, label: "나만의 길 만들기", narrowOnly: true },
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

// 닉네임 펼침 메뉴: 누르면 열리고, 바깥을 누르거나 Esc를 누르거나 다른 화면으로 가면 닫힌다.
const accountOpen = ref(false);
const account = ref<HTMLElement>();
const accountButton = ref<HTMLButtonElement>();
function onOutside(event: PointerEvent) {
  if (!account.value?.contains(event.target as Node)) accountOpen.value = false;
}
function onKey(event: KeyboardEvent) {
  if (event.key !== "Escape" || !accountOpen.value) return;
  accountOpen.value = false;
  accountButton.value?.focus();
}
onMounted(() => {
  document.addEventListener("pointerdown", onOutside);
  document.addEventListener("keydown", onKey);
});
onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onOutside);
  document.removeEventListener("keydown", onKey);
});
watch(
  () => route.fullPath,
  () => (accountOpen.value = false),
);

async function logout() {
  accountOpen.value = false;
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
        <div v-if="auth.isLoggedIn" ref="account" class="account">
          <button
            ref="accountButton"
            type="button"
            class="me"
            aria-controls="account-menu"
            :aria-expanded="accountOpen"
            @click="accountOpen = !accountOpen"
          >
            <!-- 먹선 원 안의 사람. 길 만들기 먹선 버튼과 같은 선 -->
            <span class="avatar" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <circle cx="12" cy="9" r="3.6" />
                <path d="M5.5 19.5c1.2-3.3 3.6-5 6.5-5s5.3 1.7 6.5 5" />
              </svg>
            </span>
            <span class="nickname">{{ auth.member?.nickname }}</span>
            <svg class="caret" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m7 10 5 5 5-5" />
            </svg>
          </button>
          <!-- 먹선 상자. 가리키면 먹으로 채운다 -->
          <div v-show="accountOpen" id="account-menu" class="account-menu">
            <RouterLink :to="{ name: 'mypage' }"
              >나의 공간
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 7h9v9M17 7 7 17" /></svg
            ></RouterLink>
            <RouterLink :to="{ name: 'my-info' }"
              >내 정보
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 7h9v9M17 7 7 17" /></svg
            ></RouterLink>
            <button type="button" class="out" @click="logout">로그아웃</button>
          </div>
        </div>
        <template v-else>
          <RouterLink :to="{ name: 'login', query: { redirect: route.fullPath } }"
            >로그인</RouterLink
          >
          <RouterLink :to="{ name: 'signup' }">회원가입</RouterLink>
        </template>
        <!-- 서비스의 대표 동작. 로그인 여부와 관계없이 늘 오른쪽 끝에 둔다. 홈의 링크 버튼과 같은 먹선 네모 -->
        <RouterLink class="make" :to="{ name: 'course-maker' }"
          >나만의 길 만들기
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg
        ></RouterLink>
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
.me {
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
.side > a:not(.make),
.me {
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
.side > a:not(.make):hover,
.menu a.router-link-active {
  color: var(--color-text);
}
.menu a.router-link-active {
  font-weight: 700;
}
.narrow-only {
  display: none !important;
}

/* 닉네임 버튼. 내 닉네임은 다른 회원 메뉴보다 진하게 */
.me {
  gap: 10px;
  color: var(--color-text);
  cursor: pointer;
}
.caret {
  /* 꺾쇠는 닉네임에 딸린 것이라 가깝게. 높이는 아이콘처럼 글자 가운데에 */
  margin-left: -4px;
  translate: 0 1px;
  width: 14px;
  height: 14px;
  fill: none;
  stroke: var(--color-text-muted);
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: rotate 0.25s ease;
}
.me[aria-expanded="true"] .caret {
  rotate: 180deg;
}

/* 닉네임 펼침 메뉴: 1px 먹선 상자, 고정폭 글자와 ↗. 가리키면 먹으로 채운다 */
.account {
  position: relative;
}
.account-menu {
  position: absolute;
  top: calc(100% + 8px);
  right: 16px;
  display: grid;
  min-width: 200px;
  border: 1px solid var(--color-text);
  background: var(--color-bg);
}
.account-menu a,
.account-menu .out {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 0;
  padding: 11px 14px;
  border: 0;
  border-radius: 0;
  background: none;
  box-shadow: none;
  color: var(--color-text);
  font:
    500 var(--text-xs) / 1.4 ui-monospace,
    "SF Mono",
    Menlo,
    Consolas,
    monospace;
  letter-spacing: 0.06em;
  text-align: left;
  cursor: pointer;
  transition:
    background 0.2s ease,
    color 0.2s ease;
}
.account-menu a + a {
  border-top: 1px solid var(--color-border);
}
.account-menu .out {
  border-top: 1px solid var(--color-text);
  color: var(--color-text-secondary);
}
.account-menu a:hover,
.account-menu .out:hover {
  background: var(--color-text);
  color: var(--color-bg);
}
.account-menu svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.avatar {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1px solid currentColor;
  border-radius: 50%;
  /* 한글은 줄 가운데보다 1px쯤 아래에 앉아, 아이콘을 그만큼 내려 닉네임 글자 가운데에 맞춘다 */
  translate: 0 1px;
}
.avatar svg {
  width: 22px;
  height: 22px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
}

/* 길 만들기: 1px 먹선 테두리의 각진 네모. 가리키거나 길 만들기 화면에 있으면 먹으로 채운다 */
.make {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  /* 상단바의 기준선은 메뉴·닉네임 글자의 가운데다. 한글이 1px쯤 아래에 앉는 만큼 내려 맞춘다 */
  translate: 0 1px;
  /* 앞 메뉴와는 24px(그 메뉴의 여백 16px + 8px), 화면 끝과는 16px */
  margin: 0 16px 0 8px;
  padding: 0 12px 0 14px;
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
  .side > a,
  .nickname {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* 아이콘 때문에 상단바가 높아지지 않게 작게 */
  .avatar {
    width: 24px;
    height: 24px;
  }
  .avatar svg {
    width: 17px;
    height: 17px;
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
