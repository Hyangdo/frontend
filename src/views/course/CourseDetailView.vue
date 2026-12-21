<script setup lang="ts">
import { useRoute, RouterLink } from "vue-router";
import ScreenStub from "@/components/ScreenStub.vue";
const route = useRoute();
const created = history.state?.createdCourse;
</script>
<template>
  <section
    v-if="created && String(created) === route.params.id"
    class="wrap"
    style="padding-block: 48px"
  >
    <h1>길을 저장했습니다</h1>
    <p>등록 번호 {{ created }}</p>
    <RouterLink to="/course-maker">새 길 만들기</RouterLink>
  </section>
  <ScreenStub v-else id="SCR-05" title="길 상세" />
</template>
