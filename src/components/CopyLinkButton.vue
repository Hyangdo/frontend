<script setup lang="ts">
import { ref } from "vue";

// 지금 보고 있는 화면의 주소를 복사한다.
// icon이면 아이콘만 든 네모 버튼이 되고, 복사한 뒤 잠깐 버튼 위에 문구를 띄운다.
defineProps<{ icon?: boolean }>();

const state = ref<"idle" | "copied" | "failed">("idle");
let timer: ReturnType<typeof setTimeout> | undefined;

async function copy() {
  try {
    await navigator.clipboard.writeText(location.href);
    state.value = "copied";
  } catch {
    // 권한이 없거나 보안 연결이 아니면 복사할 수 없다.
    state.value = "failed";
  }
  clearTimeout(timer);
  timer = setTimeout(() => {
    state.value = "idle";
  }, 2000);
}
</script>

<template>
  <button
    type="button"
    :class="icon ? 'tool' : 'quiet'"
    :title="icon ? '링크 복사' : undefined"
    @click="copy"
  >
    <svg v-if="icon" class="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"
      />
    </svg>
    <span aria-live="polite" :class="icon && (state === 'idle' ? 'sr-only' : 'tip')">{{
      state === "copied" ? "복사했습니다" : state === "failed" ? "복사하지 못했습니다" : "링크 복사"
    }}</span>
  </button>
</template>

<style scoped>
.tool {
  position: relative;
}
/* 아이콘 버튼의 알림: 버튼 위에 뜨는 작은 먹색 쪽지. 자리를 차지하지 않아 줄이 밀리지 않는다 */
.tip {
  position: absolute;
  right: -1px;
  bottom: calc(100% + 6px);
  padding: 4px 10px;
  background: var(--color-text);
  color: var(--color-bg);
  white-space: nowrap;
  pointer-events: none;
}
</style>
