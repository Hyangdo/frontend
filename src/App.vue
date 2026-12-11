<script setup lang="ts">
import { onMounted } from "vue";
import { RouterView } from "vue-router";
import AppHeader from "@/layouts/AppHeader.vue";
import { useRegionStore } from "@/stores/region";

const region = useRegionStore();

onMounted(() => {
  void region.determine();
});
</script>

<template>
  <AppHeader />
  <main>
    <RouterView />
  </main>
</template>
