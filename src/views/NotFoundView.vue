<script setup lang="ts">
import { RouterLink } from "vue-router";
import ArrowIcon from "@/components/ArrowIcon.vue";
</script>

<template>
  <!-- 로그인과 같은 가운데 한 단. 먹선 아래 가운데에 번호 라벨, 큰 명조 제목, 한 줄 설명, 홈으로 -->
  <section class="not-found">
    <div class="column">
      <span class="label">404</span>
      <h1>찾을 수 없는 페이지</h1>
      <p>주소가 바뀌었거나 지워진 페이지입니다.</p>
      <RouterLink class="btn" :to="{ name: 'home' }">홈으로 <ArrowIcon /></RouterLink>
    </div>
  </section>
</template>

<style scoped>
/* 다른 화면의 구역처럼 상단바 바로 아래 먹선에서 시작한다 */
.not-found {
  display: grid;
  place-items: center;
  min-height: calc(100vh - var(--header-height) - 64px);
  margin: 0 16px 64px;
  padding-block: 48px;
  border-top: 1px solid var(--color-rule);
}
.column {
  display: grid;
  justify-items: start;
  gap: 10px;
  width: min(100%, 24rem);
}
h1 {
  margin: 0;
  font-size: var(--text-3xl);
  word-break: keep-all;
}
p {
  margin: 0 0 14px;
  color: var(--color-text-muted);
}
</style>
