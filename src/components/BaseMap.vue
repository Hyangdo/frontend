<script lang="ts">
import type { Map as MapLibreMap } from "maplibre-gl";

// 모든 화면이 돌려쓰는 지도 하나. 지도를 담은 holder를 쓰는 화면의 자리로 옮겨 붙인다.
const pool: { map?: MapLibreMap; holder?: HTMLDivElement; theme?: string; busy: boolean } = {
  busy: false,
};
/** 스타일을 다 불러온 지도. load는 한 번만 생기므로 다시 쓸 때는 여기서 확인한다. */
const loaded = new WeakSet<MapLibreMap>();
</script>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import type { GeoJSONSource } from "maplibre-gl";
import type { Marker, Point, Stop } from "@/lib/kakaoMaps";
import { loadMapLibre } from "@/lib/maplibre";
import { loadMapStyle } from "@/lib/mapStyle";
import { roadPath } from "@/lib/roadRoute";

// 모든 화면이 쓰는 3D 지도. 기울어진 지도에 지형과 일차별 도로 경로를 보여준다.
// 지도 그림과 색은 lib/mapStyle이 정한다. 장소 검색은 카카오(lib/kakaoMaps)를 쓴다.
const props = defineProps<{
  center: Point;
  points: Stop[];
  selection?: Point;
  /** 길 전체가 보이게 맞춘다. 길이 바뀌면 그 길로 옮겨 간다. */
  fitRoute?: boolean;
  /** 길 따라가기에서 지금 보여주는 장소. 지도가 그곳으로 다가가 강조하고, 비우면 길 전체로 돌아온다. */
  spotlight?: Point;
  /** 이름 핀. 누르면 pick으로 key를 알린다. 목록이 바뀌면 모든 핀이 보이게 지도를 맞춘다. */
  markers?: Marker[];
  /** 미리 보기 그림으로만 쓴다. 조작할 수 없고 지도 위에 단추도 없다. */
  preview?: boolean;
}>();
const emit = defineEmits<{ select: [point: Point]; pick: [key: number] }>();

const BEARING = -15;
/** 한 곳만 볼 때의 확대 정도 */
const SPOT_ZOOM = 14;
const GESTURES = [
  "scrollZoom",
  "boxZoom",
  "dragRotate",
  "dragPan",
  "keyboard",
  "doubleClickZoom",
  "touchZoomRotate",
  "touchPitch",
] as const;
const element = ref<HTMLDivElement>();
const failed = ref(false);
/** 첫 지도 그림까지 그린 뒤에 지도를 드러낸다. */
const ready = ref(false);
let dispose = () => {};

onMounted(async () => {
  try {
    const [{ Map, Marker: Pin, NavigationControl, LngLatBounds }, style] = await Promise.all([
      loadMapLibre(),
      loadMapStyle(),
    ]);
    if (!element.value) return;
    const frame = element.value;

    const at = (p: Point): [number, number] => [p.lng, p.lat];
    const boundsOf = (points: Point[]) => {
      const bounds = new LngLatBounds();
      points.forEach((p) => bounds.extend(at(p)));
      return bounds;
    };
    // 길을 구경하는 지도는 많이 기울이고, 위치를 고르는 지도는 덜 기울여 누르기 쉽게 한다.
    const pitch = props.fitRoute ? 55 : 35;
    const camera =
      props.fitRoute && props.points.length > 1
        ? { bounds: boundsOf(props.points), fitBoundsOptions: { padding: 60 } }
        : { center: at(props.center), zoom: SPOT_ZOOM };

    // 화면을 옮길 때마다 지도를 새로 만들지 않고, 한 번 만든 지도를 이 자리로 옮겨 와 다시 쓴다.
    // 다른 지도가 아직 쓰고 있거나 테마가 바뀐 때에는 새로 만든다.
    const theme = document.documentElement.dataset.theme;
    const reuse = !pool.busy;
    if (reuse && pool.map && pool.theme !== theme) {
      pool.map.remove();
      pool.map = undefined;
    }
    const recycled = reuse && pool.map;
    const holder = recycled ? pool.holder! : document.createElement("div");
    holder.style.cssText = "width:100%;height:100%";
    frame.append(holder);
    const map =
      recycled ||
      new Map({
        container: holder,
        style,
        pitch,
        bearing: BEARING,
        attributionControl: false,
        ...camera,
      });
    if (reuse) Object.assign(pool, { map, holder, theme, busy: true });
    if (recycled) {
      map.resize();
      if (camera.bounds)
        map.fitBounds(camera.bounds, { padding: 60, pitch, bearing: BEARING, duration: 0 });
      else map.jumpTo({ ...camera, pitch, bearing: BEARING });
    }
    for (const gesture of GESTURES) map[gesture][props.preview ? "disable" : "enable"]();

    // 스타일을 불러오기 전에 난 오류는 지도를 못 그린 것으로 본다.
    const fail = () => {
      if (!loaded.has(map)) failed.value = true;
    };
    map.on("error", fail);

    const start = () => {
      loaded.add(map);
      const click = ({ lngLat }: { lngLat: { lat: number; lng: number } }) =>
        emit("select", { lat: lngLat.lat, lng: lngLat.lng });
      map.on("click", click);
      const controls = props.preview ? undefined : new NavigationControl({ visualizePitch: true });
      if (controls) map.addControl(controls, "top-right");

      const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
      /** 주어진 곳이 모두 보이게 옮겨 간다. 움직임 줄이기를 켠 기기에서는 바로 옮긴다. */
      const fit = (points: Point[]) => {
        const duration = calm ? 0 : 1500;
        if (points.length > 1)
          map.fitBounds(boundsOf(points), {
            padding: 60,
            pitch,
            bearing: BEARING,
            duration,
          });
        else if (points[0]) map.flyTo({ center: at(points[0]), zoom: SPOT_ZOOM, duration });
      };
      /** 지도 위에 올리는 둥근 표시 */
      const dot = (style: string, text = "") => {
        const el = document.createElement("span");
        el.textContent = text;
        el.style.cssText = `display:grid;place-items:center;border-radius:50%;${style}`;
        return el;
      };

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

      if (!map.getSource("route")) {
        map.addSource("route", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        map.addLayer({
          id: "route",
          type: "line",
          source: "route",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": ["get", "color"], "line-width": 4 },
        });
      }
      const route = map.getSource<GeoJSONSource>("route")!;
      const pins: InstanceType<typeof Pin>[] = [];
      let drawing = new AbortController();
      // 순서가 바뀌면 기존 핀과 선을 지우고 목록 번호로 다시 그린다.
      const draw = (points: Stop[]) => {
        drawing.abort();
        drawing = new AbortController();
        const { signal } = drawing;
        pins.splice(0).forEach((pin) => pin.remove());
        const days = new globalThis.Map<number, Stop[]>();
        for (const point of points) {
          const day = point.dayNo ?? 1;
          days.set(day, [...(days.get(day) ?? []), point]);
        }
        const lines: {
          type: "Feature";
          properties: { color: string };
          geometry: { type: "LineString"; coordinates: number[][] };
        }[] = [];
        route.setData({ type: "FeatureCollection", features: lines });
        for (const [day, stops] of days) {
          const color = colors[day - 1] ?? colors[0]!;
          stops.sort((a, b) => (a.visitOrder ?? 0) - (b.visitOrder ?? 0));
          // 선은 도로를 따라 그린다. 도로 경로를 못 받으면 장소를 직선으로 잇는다.
          if (stops.length > 1)
            void roadPath(stops, signal)
              .catch(() => stops.map(at))
              .then((coordinates) => {
                if (signal.aborted) return;
                lines.push({
                  type: "Feature",
                  properties: { color },
                  geometry: { type: "LineString", coordinates },
                });
                route.setData({ type: "FeatureCollection", features: lines });
              });
          stops.forEach((stop, index) => {
            const pin = dot(
              `background:${color};color:white;border:2px solid white;width:32px;height:32px;box-shadow:0 1px 4px #0006`,
              String(index + 1),
            );
            pins.push(new Pin({ element: pin }).setLngLat(at(stop)).addTo(map));
          });
        }
      };
      // 부모가 같은 길을 새 배열로 다시 넘겨도 지도를 흔들지 않게, 내용이 바뀐 때만 다시 그린다.
      const stopPoints = watch(
        () => props.points.map((p) => [p.lat, p.lng, p.dayNo, p.visitOrder].join()).join(";"),
        () => {
          draw(props.points);
          if (props.fitRoute) fit(props.points);
        },
      );
      draw(props.points);

      // 가운데가 바뀌면 뚝 끊어 옮기지 않고 그곳으로 미끄러져 간다.
      const stopCenter = watch(
        () => props.center,
        (p) => map.flyTo({ center: at(p), duration: calm ? 0 : 900 }),
        { deep: true },
      );

      // 길 따라가기: 지금 장소로 다가가 강조한다. 끝나면 길 전체가 보이게 돌아온다.
      const stopSpotlight = watch(
        () => props.spotlight,
        (point, _, cleanup) => {
          if (!point) return fit(props.points);
          map.flyTo({ center: at(point), zoom: 12.5, duration: calm ? 0 : 1200 });
          const ring = new Pin({
            element: dot(
              "width:52px;height:52px;border:4px solid var(--color-action-accent);box-shadow:0 0 0 6px #ffffffaa;pointer-events:none",
            ),
          })
            .setLngLat(at(point))
            .addTo(map);
          cleanup(() => ring.remove());
        },
      );

      const markerPins: InstanceType<typeof Pin>[] = [];
      let fitted = "";
      const stopMarkers = watch(
        () => props.markers,
        (markers = []) => {
          markerPins.splice(0).forEach((pin) => pin.remove());
          for (const marker of markers) {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = marker.label;
            button.style.cssText = `min-height:0;padding:4px 10px;border:2px solid white;border-radius:99px;background:${marker.active ? "var(--color-action-accent)" : "var(--color-action-primary)"};color:${marker.active ? "var(--color-on-action-accent)" : "var(--color-on-action-primary)"};font:700 13px var(--font-body);white-space:nowrap;cursor:pointer;box-shadow:0 1px 4px #0006`;
            // 핀을 눌러도 지도의 click(위치 고르기)이 생기지 않게 한다.
            button.addEventListener("click", (event) => {
              event.stopPropagation();
              emit("pick", marker.key);
            });
            markerPins.push(
              new Pin({ element: button, anchor: "bottom" }).setLngLat(at(marker)).addTo(map),
            );
          }
          // 선택만 바뀐 때는 지도를 움직이지 않는다.
          const keys = markers.map((m) => m.key).join(",");
          if (keys === fitted) return;
          fitted = keys;
          fit(markers);
        },
        { deep: true, immediate: true },
      );

      const stopSelection = watch(
        () => props.selection,
        (point, _, cleanup) => {
          if (!point) return;
          const preview = new Pin({
            element: dot(
              "width:22px;height:22px;background:#fff;border:4px solid #1c1c1e;box-shadow:0 0 0 4px #ffffff88",
            ),
          })
            .setLngLat(at(point))
            .addTo(map);
          cleanup(() => preview.remove());
        },
        { immediate: true },
      );

      const show = () => {
        ready.value = true;
      };
      // 처음 만든 지도는 다 그린 뒤에 드러낸다. 다시 쓰는 지도는 이미 그릴 준비가 돼 있어 바로 드러낸다.
      const shown = recycled ? "render" : "idle";
      map.once(shown, show);
      map.triggerRepaint();
      release = () => {
        drawing.abort();
        stopPoints();
        stopCenter();
        stopSpotlight();
        stopMarkers();
        stopSelection();
        pins.splice(0).forEach((pin) => pin.remove());
        markerPins.splice(0).forEach((pin) => pin.remove());
        route.setData({ type: "FeatureCollection", features: [] });
        map.off(shown, show);
        map.off("click", click);
        if (controls) map.removeControl(controls);
      };
    };
    // 지도에서 이 화면이 올린 것을 걷어 낸다. 다시 쓰는 지도는 떼어 두기만 하고, 따로 만든 지도는 지운다.
    let release = () => {
      map.off("load", start);
    };
    dispose = () => {
      release();
      map.off("error", fail);
      map.stop();
      if (!reuse) return map.remove();
      holder.remove();
      pool.busy = false;
    };
    if (loaded.has(map)) start();
    else map.once("load", start);
  } catch {
    failed.value = true;
  }
});

onBeforeUnmount(() => {
  dispose();
});
</script>

<template>
  <p v-if="failed" role="status">지도를 불러오지 못했습니다. 네트워크를 확인해 주세요.</p>
  <div v-else class="frame">
    <p v-if="!ready" class="muted" role="status">지도를 불러오는 중…</p>
    <div ref="element" class="map" :class="{ ready }" aria-label="방문 순서 지도"></div>
  </div>
</template>

<style scoped>
.frame {
  position: relative;
  height: var(--map-height, 340px);
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--color-bg-subtle);
}
.frame p {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  margin: 0;
  animation: breathe 1.6s ease-in-out infinite alternate;
}
/* 준비될 때까지 숨겼다가 서서히 드러낸다 */
.map {
  height: 100%;
  opacity: 0;
  transition: opacity 0.6s ease;
}
.map.ready {
  opacity: 1;
}
@keyframes breathe {
  from {
    opacity: 0.4;
  }
}
</style>
