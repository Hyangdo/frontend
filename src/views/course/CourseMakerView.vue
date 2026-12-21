<script setup lang="ts">
import { ref } from "vue";
import KakaoMap from "@/components/KakaoMap.vue";
import type { Point } from "@/lib/kakaoMaps";
import { SIDO, type SidoCode } from "@/constants/sido";
const sido = ref<SidoCode>();
const selected = ref<Point>();
const center = { lat: 36.1284, lng: 128.3308 };
</script>
<template>
  <section class="wrap">
    <h1>길 만들기</h1>
    <label
      >시·도
      <select v-model="sido">
        <option disabled :value="undefined">지역 선택</option>
        <option v-for="(name, code) in SIDO" :key="code" :value="code">{{ name }}</option>
      </select></label
    >
    <p>지도에서 방문할 장소를 선택하세요.</p>
    <KakaoMap
      :center="selected ?? center"
      :points="selected ? [selected] : []"
      @select="selected = $event"
    />
    <p v-if="selected" role="status">
      선택 위치 · 위도 {{ selected.lat.toFixed(5) }} / 경도 {{ selected.lng.toFixed(5) }}
    </p>
  </section>
</template>
<style scoped>
section {
  padding-block: 36px;
}
select {
  padding: 8px 12px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 8px;
}
</style>
