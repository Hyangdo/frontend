<script setup lang="ts">
import { ref } from "vue";
import type { NewCourse } from "@/api/courses";
import { SIDO, SIDO_ORDER, type SidoCode } from "@/constants/sido";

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
  <!-- 읽는 화면의 머리와 같은 모양으로 쓴다: 큰 명조 제목, 그 아래 작은 선택 상자와 해시태그 -->
  <div class="meta">
    <label>
      <span class="sr-only">길 제목</span>
      <input v-model="title" class="pen big" maxlength="100" placeholder="길 제목" required /><small
        >{{ errors.title }}</small
      >
    </label>
    <div class="picks">
      <label>
        <span class="sr-only">시·도</span>
        <select v-model="sido" class="pick" required>
          <option disabled :value="undefined">시·도 선택</option>
          <option v-for="code in SIDO_ORDER" :key="code" :value="code">
            {{ SIDO[code] }}
          </option>
        </select>
      </label>
      <label>
        <span class="sr-only">공개 범위</span>
        <select v-model="visibility" class="pick">
          <option value="PUBLIC">전체 공개</option>
          <option value="PRIVATE">나만 보기</option>
        </select>
      </label>
      <!-- 단 해시태그: 누르면 지운다 -->
      <button
        v-for="(t, i) in tags"
        :key="t"
        type="button"
        class="tag"
        :aria-label="t + ' 삭제'"
        @click="tags = tags.filter((_, index) => index !== i)"
      >
        #{{ t }} ×
      </button>
    </div>
    <small>{{ errors.sidoCode }}</small>
    <label>
      <span class="sr-only">해시태그</span>
      <input
        v-model="tag"
        class="pen"
        :disabled="tags.length === 5"
        placeholder="해시태그 · 입력 후 Enter · 최대 5개"
        @keydown.enter.prevent="!$event.isComposing && addTag()"
      />
    </label>
    <small>{{ tagError || errors.hashtags }}</small>
  </div>
</template>

<style scoped>
.meta {
  display: grid;
  gap: 10px;
  width: 100%;
}
label {
  display: block;
}
.picks {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
/* 단 해시태그: 고정폭 라벨. 가리키면 지울 수 있음을 알린다 */
.tag {
  min-height: 32px;
  padding: 0 6px;
  border: 0;
  color: var(--color-text-secondary);
  font-size: var(--text-2xs);
}
.tag:hover:where(:not(:disabled)) {
  background: none;
  color: var(--color-danger);
}
small:empty {
  display: none;
}
</style>
