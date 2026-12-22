<script setup lang="ts">
import { ref } from "vue";
import type { NewCourse } from "@/api/courses";
import { SIDO, type SidoCode } from "@/constants/sido";

// 길의 기본 정보: 제목, 시·도, 공개 범위, 해시태그
const title = defineModel<string>("title", { required: true });
const sido = defineModel<SidoCode | undefined>("sido", { required: true });
const visibility = defineModel<NewCourse["visibility"]>("visibility", { required: true });
const tags = defineModel<string[]>("tags", { required: true });
defineProps<{ errors: Record<string, string> }>();

const tag = ref("");
const tagError = ref("");

function addTag() {
  const value = tag.value.trim().replace(/^#/, "");
  tagError.value = "";
  if (!value || /\s/.test(value) || value.length > 20 || tags.value.length >= 5) {
    tagError.value = "공백 없이 1~20자로 최대 5개까지 입력하세요.";
    return false;
  }
  if (!tags.value.includes(value)) tags.value = [...tags.value, value];
  tag.value = "";
  return true;
}

/** 입력칸에 쓰다 만 해시태그가 있으면 담는다. 담지 못하면 false. 저장 직전에 부른다. */
function commitTag() {
  if (tag.value.trim()) return addTag();
  tagError.value = "";
  return true;
}
defineExpose({ commitTag });
</script>

<template>
  <div class="meta card">
    <label
      >길 제목<input
        v-model="title"
        maxlength="100"
        placeholder="예) 구미에서 보내는 이틀"
        required
      /><small>{{ errors.title }}</small></label
    >
    <label
      >시·도<select v-model="sido" required>
        <option disabled :value="undefined">지역 선택</option>
        <option v-for="(label, code) in SIDO" :key="code" :value="code">
          {{ label }}
        </option></select
      ><small>{{ errors.sidoCode }}</small></label
    >
    <label
      >공개 범위<select v-model="visibility">
        <option value="PUBLIC">전체 공개</option>
        <option value="PRIVATE">나만 보기</option>
      </select></label
    >
    <div>
      <label
        >해시태그<input
          v-model="tag"
          :disabled="tags.length === 5"
          placeholder="입력 후 Enter · 최대 5개"
          @keydown.enter.prevent="!$event.isComposing && addTag()"
      /></label>
      <small>{{ tagError || errors.hashtags }}</small>
      <div class="row">
        <button
          v-for="(t, i) in tags"
          :key="t"
          type="button"
          class="chip"
          :aria-label="t + ' 삭제'"
          @click="tags = tags.filter((_, index) => index !== i)"
        >
          #{{ t }} ×
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.meta {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr 1.5fr;
  align-items: start;
  gap: 18px;
  margin-bottom: 24px;
}
label {
  display: block;
  font-weight: 600;
  font-size: 14px;
}
label input,
label select {
  display: block;
  margin-top: 5px;
  font-weight: 400;
  font-size: 16px;
}
small:not(:empty) {
  display: block;
  color: var(--acc);
  margin-top: 6px;
}
.chip {
  margin-top: 8px;
  min-height: 32px;
}
@media (max-width: 900px) {
  .meta {
    grid-template-columns: 1fr 1fr;
  }
  .row {
    gap: 6px;
  }
}
@media (max-width: 480px) {
  .meta {
    gap: 10px;
  }
  .meta label:first-child,
  .meta > div {
    grid-column: 1/-1;
  }
}
</style>
