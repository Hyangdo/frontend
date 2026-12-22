<script setup lang="ts">
import { ref } from "vue";

// 지금 보고 있는 화면의 주소를 복사한다.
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
  <button type="button" class="quiet" @click="copy">
    <span aria-live="polite">{{
      state === "copied" ? "복사했습니다" : state === "failed" ? "복사하지 못했습니다" : "링크 복사"
    }}</span>
  </button>
</template>
