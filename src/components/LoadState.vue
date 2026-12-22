<script setup lang="ts">
// 불러오는 중, 오류와 다시 시도, 빈 목록 문구. 다 불러오면 기본 슬롯을 보여준다.
defineProps<{
  loading: boolean;
  error?: string;
  loadingText: string;
  /** 불러왔지만 보여줄 것이 없을 때의 문구. 없으면 표시하지 않는다. */
  emptyText?: string;
  empty?: boolean;
}>();
defineEmits<{ retry: [] }>();
</script>

<template>
  <div v-if="error">
    <p role="alert">{{ error }}</p>
    <button type="button" @click="$emit('retry')">다시 시도</button>
  </div>
  <p v-else-if="loading" role="status">{{ loadingText }}</p>
  <template v-else>
    <p v-if="empty && emptyText" class="muted">{{ emptyText }}</p>
    <slot />
  </template>
</template>

<style scoped>
[role="alert"] {
  color: var(--acc);
}
</style>
