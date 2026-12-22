<script setup lang="ts">
import { onMounted, ref } from "vue";
import { loadMaps, type Point } from "@/lib/kakaoMaps";

// 그 위치의 거리 사진(카카오 로드뷰). 끌어서 둘러볼 수 있다.
// 근처에 찍힌 사진이 없거나 불러오지 못하면 구역을 통째로 보여주지 않는다.
const props = defineProps<{ point: Point }>();

/** 이 거리 안에서 가장 가까운 사진을 찾는다(m). */
const RADIUS = 100;
/** from에서 to를 바라보는 방향. 북쪽이 0이고 시계 방향으로 커진다(도). */
function bearing(from: Point, to: Point) {
  const rad = Math.PI / 180;
  const dLng = (to.lng - from.lng) * rad;
  const y = Math.sin(dLng) * Math.cos(to.lat * rad);
  const x =
    Math.cos(from.lat * rad) * Math.sin(to.lat * rad) -
    Math.sin(from.lat * rad) * Math.cos(to.lat * rad) * Math.cos(dLng);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

const element = ref<HTMLDivElement>();
const state = ref<"loading" | "shown" | "none">("loading");

onMounted(async () => {
  try {
    const maps = await loadMaps();
    const position = new maps.LatLng(props.point.lat, props.point.lng);
    new maps.RoadviewClient().getNearestPanoId(position, RADIUS, (panoId) => {
      if (panoId === null || !element.value) {
        state.value = "none";
        return;
      }
      const roadview = new maps.Roadview(element.value);
      // 사진은 길 위에서 찍은 것이라, 불러온 뒤 장소 쪽을 바라보게 돌린다.
      maps.event.addListener(roadview, "init", () => {
        const from = roadview.getPosition();
        roadview.setViewpoint({
          pan: bearing({ lat: from.getLat(), lng: from.getLng() }, props.point),
          tilt: 0,
          zoom: 0,
        });
      });
      roadview.setPanoId(panoId, position);
      state.value = "shown";
    });
  } catch {
    state.value = "none";
  }
});
</script>

<template>
  <section v-if="state !== 'none'" class="street" aria-label="거리 보기">
    <h2>거리 보기</h2>
    <div ref="element" class="view"></div>
  </section>
</template>

<style scoped>
.street {
  margin-top: 32px;
}
h2 {
  margin: 0 0 12px;
}
.view {
  height: 340px;
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--color-bg-subtle);
}
</style>
