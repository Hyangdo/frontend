<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from "vue";
import { loadMaps, type Marker, type Point, type Stop, type Pin } from "@/lib/kakaoMaps";
const props = defineProps<{
  center: Point;
  points: Stop[];
  selection?: Point;
  fitRoute?: boolean;
  /** 길 따라가기에서 지금 보여주는 장소. 지도가 그곳으로 다가가 강조하고, 비우면 길 전체로 돌아온다. */
  spotlight?: Point;
  /** 이름 핀. 누르면 pick으로 key를 알린다. 목록이 바뀌면 모든 핀이 보이게 지도를 맞춘다. */
  markers?: Marker[];
}>();
const emit = defineEmits<{ select: [point: Point]; pick: [key: number] }>();
const element = ref<HTMLDivElement>();
const failed = ref(false);
const fail = () => {
  failed.value = true;
};
let dispose = () => {};
onMounted(async () => {
  try {
    const maps = await loadMaps();
    if (!element.value) return;
    const position = (p: Point) => new maps.LatLng(p.lat, p.lng);
    const map = new maps.Map(element.value, { center: position(props.center), level: 5 });
    if (props.fitRoute && props.points.length > 1) {
      const bounds = new maps.LatLngBounds();
      props.points.forEach((point) => bounds.extend(position(point)));
      map.setBounds(bounds);
    }
    const click = ({ latLng }: { latLng: InstanceType<typeof maps.LatLng> }) =>
      emit("select", { lat: latLng.getLat(), lng: latLng.getLng() });
    maps.event.addListener(map, "click", click);
    const pins: Pin[] = [];
    // 일차별 색은 main.css의 --pin-1 ~ --pin-7을 따른다. 변수를 못 읽으면 기본값을 쓴다.
    const css = getComputedStyle(document.documentElement);
    const colors = [
      "#1d4f91",
      "#b13825",
      "#14704b",
      "#7543a3",
      "#995000",
      "#006978",
      "#a32161",
    ].map((fallback, i) => css.getPropertyValue(`--pin-${i + 1}`).trim() || fallback);
    const clear = () => pins.splice(0).forEach((pin) => pin.setMap(null));
    const stopCenter = watch(
      () => props.center,
      (p) => map.setCenter(position(p)),
      { deep: true },
    );
    // 순서가 바뀌면 기존 마커를 제거하고 목록 번호로 다시 그린다.
    const stopPins = watch(
      () => props.points,
      (points) => {
        clear();

        const days = new Map<number, Stop[]>();
        for (const point of points) {
          const day = point.dayNo ?? 1;
          const stops = days.get(day) ?? [];
          stops.push(point);
          days.set(day, stops);
        }
        for (const [day, stops] of days) {
          const color = colors[day - 1] ?? colors[0]!;
          stops.sort((a, b) => (a.visitOrder ?? 0) - (b.visitOrder ?? 0));
          const path = stops.map(position);
          if (path.length > 1)
            pins.push(new maps.Polyline({ map, path, strokeColor: color, strokeWeight: 4 }));
          path.forEach((pos, index) => {
            pins.push(
              new maps.CustomOverlay({
                map,
                position: pos,
                yAnchor: 0.5,
                content: `<span style="display:grid;place-items:center;background:${color};color:white;border:2px solid white;border-radius:50%;width:32px;height:32px">${index + 1}</span>`,
              }),
            );
          });
        }
      },
      { deep: true, immediate: true },
    );
    // 길 따라가기: 지금 장소로 다가가 강조한다. 끝나면 길 전체가 보이게 돌아온다.
    const SPOT_LEVEL = 6;
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const fitAll = () => {
      if (props.points.length < 2) return;
      const bounds = new maps.LatLngBounds();
      props.points.forEach((point) => bounds.extend(position(point)));
      map.setBounds(bounds);
    };
    const stopSpotlight = watch(
      () => props.spotlight,
      (point, before, cleanup) => {
        if (!point) {
          if (before) fitAll();
          return;
        }
        // 처음에만 확대한다. 움직임 줄이기를 켠 기기에서는 부드러운 이동 없이 바로 옮긴다.
        if (!before) map.setLevel(SPOT_LEVEL, { animate: !calm });
        if (calm) map.setCenter(position(point));
        else map.panTo(position(point));
        const ring = new maps.CustomOverlay({
          map,
          position: position(point),
          yAnchor: 0.5,
          content:
            '<span style="display:block;width:52px;height:52px;border-radius:50%;border:4px solid var(--color-action-accent);box-shadow:0 0 0 6px #ffffffaa;pointer-events:none"></span>',
        });
        cleanup(() => ring.setMap(null));
      },
    );
    const markerPins: Pin[] = [];
    let fitted = "";
    const stopMarkers = watch(
      () => props.markers,
      (markers = []) => {
        markerPins.splice(0).forEach((pin) => pin.setMap(null));
        for (const marker of markers) {
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = marker.label;
          button.style.cssText = `min-height:0;padding:4px 10px;border:2px solid white;border-radius:99px;background:${marker.active ? "var(--color-action-accent)" : "var(--color-action-primary)"};color:${marker.active ? "var(--color-on-action-accent)" : "var(--color-on-action-primary)"};font:700 13px var(--font-body);white-space:nowrap;cursor:pointer;box-shadow:0 1px 4px #0006`;
          button.addEventListener("click", () => emit("pick", marker.key));
          markerPins.push(
            new maps.CustomOverlay({
              map,
              position: position(marker),
              yAnchor: 1,
              content: button,
              clickable: true,
            }),
          );
        }
        // 선택만 바뀐 때는 지도를 움직이지 않는다.
        const keys = markers.map((m) => m.key).join(",");
        if (keys === fitted) return;
        fitted = keys;
        if (markers.length > 1) {
          const bounds = new maps.LatLngBounds();
          markers.forEach((marker) => bounds.extend(position(marker)));
          map.setBounds(bounds);
        } else if (markers[0]) {
          map.setCenter(position(markers[0]));
        }
      },
      { deep: true, immediate: true },
    );
    const stopSelection = watch(
      () => props.selection,
      (point, _, cleanup) => {
        if (!point) return;
        const preview = new maps.CustomOverlay({
          map,
          position: position(point),
          yAnchor: 0.5,
          content:
            '<span style="display:block;background:#fff;border:4px solid #1c1c1e;width:22px;height:22px;border-radius:50%;box-shadow:0 0 0 4px #ffffff88"></span>',
        });
        cleanup(() => preview.setMap(null));
      },
      { immediate: true },
    );
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            const current = map.getCenter();
            map.relayout();
            map.setCenter(current);
          });
    observer?.observe(element.value);
    dispose = () => {
      observer?.disconnect();
      stopSelection();
      stopSpotlight();
      stopMarkers();
      markerPins.splice(0).forEach((pin) => pin.setMap(null));
      stopCenter();
      stopPins();
      clear();
      maps.event.removeListener(map, "click", click);
    };
  } catch {
    fail();
  }
});
onBeforeUnmount(() => {
  dispose();
});
</script>
<template>
  <p v-if="failed" role="status">
    카카오맵을 불러오지 못했습니다. 지도 설정과 네트워크를 확인해 주세요.
  </p>
  <div
    v-else
    ref="element"
    aria-label="방문 순서 지도"
    style="
      height: var(--map-height, 340px);
      background: var(--color-bg-subtle);
      border-radius: var(--radius-lg);
    "
  ></div>
</template>
