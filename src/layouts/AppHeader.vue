<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import RegionPicker from "@/components/RegionPicker.vue";
import { useAuthStore } from "@/stores/auth";
import { useRegionStore } from "@/stores/region";

const auth = useAuthStore();
const region = useRegionStore();
const route = useRoute();
const router = useRouter();

const menu = [
  { to: { name: "course-maker" }, label: "길 만들기" },
  { to: { name: "course-post-list" }, label: "길 추천" },
  { to: { name: "ai-course" }, label: "AI 길 추천" },
  { to: { name: "free-post-list" }, label: "자유게시판" },
  { to: { name: "notice-list" }, label: "공지" },
];

const pickerOpen = ref(false);
const selectedCode = computed({
  get: () => region.current?.regionCode ?? null,
  set: (code) => {
    if (!code) return;
    void region.selectManually(code).then(() => {
      pickerOpen.value = false;
    });
  },
});

// 위치도 활동 지역도 쓸 수 없으면 지역 선택을 바로 펼친다.
watch(
  () => region.needsSelection,
  (needs) => {
    if (needs) pickerOpen.value = true;
  },
  { immediate: true },
);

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
          class="region"
          :aria-expanded="pickerOpen"
          aria-controls="region-panel"
          @click="pickerOpen = !pickerOpen"
        >
          {{ region.current?.sigunguName ?? "지역 선택" }} ▾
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

    <div v-if="pickerOpen" id="region-panel" class="panel">
      <div class="wrap panel-inner">
        <p v-if="region.needsSelection">지역을 골라 주세요.</p>
        <RegionPicker v-model="selectedCode" />
      </div>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  background: var(--indbg);
  color: #fff;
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
.link,
.region {
  color: #fff;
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
.link,
.region {
  min-height: 40px;
  padding: 8px 12px;
  border: 0;
  border-radius: 8px;
  background: none;
  font-weight: 500;
}

.menu a.router-link-active {
  background: rgb(255 255 255 / 18%);
}

.region {
  border: 1px solid rgb(255 255 255 / 40%);
}

.panel {
  background: var(--card);
  color: var(--ink);
  border-bottom: 1px solid var(--line);
}

.panel-inner {
  max-width: 480px;
  margin-inline: auto 0;
  padding-block: 12px;
}

.panel-inner p {
  margin: 0 0 8px;
}
</style>
