<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import { loadMaps, type Point } from "@/lib/kakaoMaps";

// 그 위치의 거리 사진(카카오 로드뷰). 경치만 보여준다: 끌어서 둘러볼 수는 있지만 단추와 이동 화살표는 없다.
// 위치가 바뀌면 그 자리의 사진으로 바꾼다.
// 근처에 찍힌 사진이 없거나 불러오지 못하면 구역을 통째로 보여주지 않는다.
// 제목은 기본 슬롯으로 바꿀 수 있다. 높이는 --street-height로 정한다.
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
    if (!element.value) return;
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
    watch(
      () => [props.point.lat, props.point.lng] as const,
      ([lat, lng]) => {
        const position = new maps.LatLng(lat, lng);
        new maps.RoadviewClient().getNearestPanoId(position, RADIUS, (panoId) => {
          // 그 사이에 다른 곳으로 바뀌었으면 늦게 온 답은 버린다.
          if (props.point.lat !== lat || props.point.lng !== lng) return;
          if (panoId === null) {
            state.value = "none";
            return;
          }
          state.value = "shown";
          roadview.setPanoId(panoId, position);
        });
      },
      { immediate: true },
    );
  } catch {
    state.value = "none";
  }
});
</script>

<template>
  <!-- 로드뷰가 붙을 자리는 남겨 둬야 해서, 사진이 없을 때에도 지우지 않고 숨긴다. -->
  <section v-show="state !== 'none'" class="street" aria-label="거리 보기">
    <slot><h2>거리 보기</h2></slot>
    <!-- 휠은 로드뷰 확대에 쓰이지 않고 페이지를 내리게, 로드뷰에 닿기 전에 막는다. -->
    <div ref="element" class="view" @wheel.capture.stop></div>
  </section>
</template>

<style scoped>
h2 {
  margin: 0 0 12px;
}
.view {
  height: var(--street-height, 340px);
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--color-bg-subtle);
}
/* 로드뷰가 만드는 조작 요소를 숨긴다: 확대·나침반 단추, 이동 화살표, 도로 이름, 미니맵 */
.view :deep(:is([id^="_box_util_"], [id^="_al_"], [id^="_il_"], [id^="_mm_"])) {
  display: none !important;
}
</style>
