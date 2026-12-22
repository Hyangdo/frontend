<script setup lang="ts" generic="T extends string | number">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";

// 문장 속에서 낱말을 고르는 칸. 고른 값은 둘레 글자와 같은 크기로 보이고,
// 누르면 작은 고정폭 글자의 먹선 상자가 열린다(상단바 닉네임 메뉴와 같은 모양).
// 브라우저 기본 select는 큰 글자 크기를 그대로 받아 메뉴가 화면만 하게 커져서 쓰지 않는다.
const props = defineProps<{
  /** 무엇을 고르는지. 읽어 주는 이름으로 쓴다 */
  label: string;
  options: { value: T; label: string }[];
  /** 상자의 칸 수 */
  columns?: number;
}>();
const model = defineModel<T>({ required: true });

const open = ref(false);
const root = ref<HTMLElement>();
const button = ref<HTMLButtonElement>();
const current = computed(() => props.options.find((o) => o.value === model.value)?.label);

function choose(value: T) {
  model.value = value;
  open.value = false;
  button.value?.focus();
}
// 바깥을 누르거나 Esc를 누르면 닫는다.
function onOutside(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node)) open.value = false;
}
function onKey(event: KeyboardEvent) {
  if (event.key !== "Escape" || !open.value) return;
  open.value = false;
  button.value?.focus();
}
onMounted(() => {
  document.addEventListener("pointerdown", onOutside);
  document.addEventListener("keydown", onKey);
});
onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onOutside);
  document.removeEventListener("keydown", onKey);
});
</script>

<template>
  <span ref="root" class="pick">
    <button
      ref="button"
      type="button"
      class="value"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-label="`${label}: ${current}`"
      @click="open = !open"
    >
      {{ current }}
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg>
    </button>
    <span
      v-show="open"
      class="menu"
      role="listbox"
      :aria-label="label"
      :style="{ '--columns': columns ?? options.length }"
    >
      <button
        v-for="option in options"
        :key="option.value"
        type="button"
        role="option"
        :aria-selected="option.value === model"
        @click="choose(option.value)"
      >
        {{ option.label }}
      </button>
    </span>
  </span>
</template>

<style scoped>
.pick {
  position: relative;
  display: inline-block;
}
/* 고른 값: 둘레 글자를 그대로 따르고, 고를 수 있다는 표시로 황토색과 밑줄 */
.value {
  gap: 0.12em;
  min-height: 0;
  padding: 0 0.08em;
  border: 0;
  border-bottom: 2px solid var(--color-rule);
  background: none;
  color: var(--hd-ocher-300);
  font: inherit;
  letter-spacing: inherit;
  line-height: 1.2;
}
.value:hover,
.value[aria-expanded="true"] {
  background: none;
  color: var(--hd-ocher-100);
}
.value .icon {
  width: 0.28em;
  height: 0.28em;
  stroke-width: 2.4;
  transition: rotate 0.25s ease;
}
.value[aria-expanded="true"] .icon {
  rotate: 180deg;
}
.menu {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(var(--columns), auto);
  /* 고른 값의 폭에 눌려 칸이 좁아지지 않게 한다 */
  width: max-content;
  border: 1px solid var(--color-rule);
  background: var(--color-bg);
}
.menu button {
  min-height: 0;
  padding: 11px 16px;
  border: 0;
  white-space: nowrap;
}
.menu [aria-selected="true"] {
  color: var(--hd-ocher-300);
}
.menu [aria-selected="true"]:hover {
  color: var(--color-bg);
}
/* 좁은 화면: 상자가 화면 밖으로 나가지 않게, 고른 값이 아니라 문장(가까운 기준 상자)의 왼쪽 아래에 연다 */
@media (max-width: 800px) {
  .pick {
    position: static;
  }
  .menu button {
    padding-inline: 12px;
  }
}
</style>
