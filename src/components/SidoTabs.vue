<script setup lang="ts">
import { useRoute, RouterLink } from "vue-router";
import { SIDO } from "@/constants/sido";
const route = useRoute();
const options = [["", "전체"] as const, ...Object.entries(SIDO)];
</script>
<template>
  <nav aria-label="시·도 선택">
    <RouterLink
      v-for="[code, label] in options"
      :key="code"
      :to="{
        path: route.path,
        query: { ...route.query, sido: code || undefined, page: undefined },
      }"
      custom
      v-slot="{ href, navigate }"
    >
      <a
        :href="href"
        :aria-current="(route.query.sido || '') === code ? 'true' : undefined"
        @click="navigate"
        >{{ label }}</a
      >
    </RouterLink>
  </nav>
</template>
<style scoped>
nav {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
a {
  padding: 8px 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-pill);
  text-decoration: none;
  background: var(--card);
}
a[aria-current] {
  background: var(--indbg);
  color: white;
}
</style>
