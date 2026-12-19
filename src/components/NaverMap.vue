<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from "vue";
import { loadMaps, type Point, type Pin } from "@/lib/naverMaps";
const props = defineProps<{ center: Point; points: Point[] }>();
const emit = defineEmits<{ select: [point: Point] }>();
const element = ref<HTMLDivElement>();
const failed = ref(false);
const fail = () => {
  failed.value = true;
};
let dispose = () => {};
onMounted(async () => {
  window.addEventListener("map-auth-error", fail);
  try {
    const maps = await loadMaps();
    if (!element.value) return;
    const position = (p: Point) => new maps.LatLng(p.lat, p.lng);
    const map = new maps.Map(element.value, { center: position(props.center), zoom: 12 });
    const click = maps.Event.addListener(map, "click", ({ coord }) =>
      emit("select", { lat: coord.lat(), lng: coord.lng() }),
    );
    let pins: Pin[] = [];
    const clear = () => pins.forEach((pin) => pin.setMap(null));
    const stopCenter = watch(
      () => props.center,
      (p) => map.setCenter(position(p)),
    );
    // 순서가 바뀌면 기존 마커를 제거하고 목록 번호로 다시 그린다.
    const stopPins = watch(
      () => props.points,
      (points) => {
        clear();
        pins = points.map(
          (point, index) =>
            new maps.Marker({
              map,
              position: position(point),
              icon: {
                content:
                  '<span style="display:grid;place-items:center;background:#1d4f91;color:white;border:2px solid white;border-radius:50%;width:32px;height:32px;transform:translate(-50%,-50%)">' +
                  (index + 1) +
                  "</span>",
              },
            }),
        );
      },
      { deep: true, immediate: true },
    );
    dispose = () => {
      stopCenter();
      stopPins();
      clear();
      maps.Event.removeListener(click);
      map.destroy();
    };
  } catch {
    fail();
  }
});
onBeforeUnmount(() => {
  window.removeEventListener("map-auth-error", fail);
  dispose();
});
</script>
<template>
  <p v-if="failed" role="status">
    네이버 지도를 불러오지 못했습니다. 장소 검색이나 좌표 입력을 이용하세요.
  </p>
  <div
    v-else
    ref="element"
    aria-label="방문 순서 지도"
    style="height: 340px; background: var(--sea); border-radius: 14px"
  ></div>
</template>
