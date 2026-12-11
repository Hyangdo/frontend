<script setup lang="ts">
import { RouterLink } from "vue-router";
</script>

<template>
  <section class="wrap not-found">
    <h1>찾을 수 없는 페이지</h1>
    <p class="muted">주소가 바뀌었거나 지워진 페이지입니다.</p>
    <RouterLink class="btn pri" :to="{ name: 'home' }">홈으로</RouterLink>
  </section>
</template>

<style scoped>
.not-found {
  padding-block: 64px;
  text-align: center;
}
</style>
