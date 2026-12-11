<script setup lang="ts">
// 아직 만들지 않은 화면의 자리 표시. 화면을 구현하면서 걷어낸다.
defineProps<{ id: string; title: string }>();
</script>

<template>
  <section class="wrap stub">
    <p class="chip">{{ id }}</p>
    <h1>{{ title }}</h1>
    <p class="muted">아직 만들지 않은 화면입니다.</p>
    <slot />
  </section>
</template>

<style scoped>
.stub {
  padding-block: 48px;
}
</style>
