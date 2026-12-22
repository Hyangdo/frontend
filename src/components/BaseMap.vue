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
  /** 길을 맞출 때 가장자리에 둘 여백(px). 지도 위에 다른 것을 겹쳐 놓을 때 그 자리를 비운다. */
  padding?: { top: number; bottom: number; left: number; right: number };
  /** 사진이 있는 장소의 핀을 번호 대신 작은 동그란 사진으로 그린다. 누르면 stop을 알린다. */
  photoPins?: boolean;
  /** 크게 띄워 보일 핀. points의 몇 번째인지. */
  highlight?: number;
  /** 가만히 있을 때 지도를 아주 천천히 좌우로 돌린다. */
  drift?: boolean;
}>();
const emit = defineEmits<{
  select: [point: Point];
  pick: [key: number];
  /** photoPins일 때 핀을 누르면 그 장소가 points의 몇 번째인지 알린다. */
  stop: [index: number];
}>();

const BEARING = -15;
/** 한 곳만 볼 때의 확대 정도 */
const SPOT_ZOOM = 14;
/** 일차별로 방문 순서대로 묶는다. */
function byDay(points: Stop[]) {
  const days = new globalThis.Map<number, Stop[]>();
  for (const point of points) {
    const day = point.dayNo ?? 1;
    days.set(day, [...(days.get(day) ?? []), point]);
  }
  for (const stops of days.values())
    stops.sort((a, b) => (a.visitOrder ?? 0) - (b.visitOrder ?? 0));
  return days;
}

const element = ref<HTMLDivElement>();
const failed = ref(false);
/** 첫 지도 그림까지 그린 뒤에 지도를 드러낸다. */
const ready = ref(false);
let dispose = () => {};

onMounted(async () => {
  // 도로 경로는 지도가 뜨기를 기다리지 않고 먼저 부른다. 결과는 roadPath가 기억해 둔다.
  for (const stops of byDay(props.points).values())
    if (stops.length > 1) roadPath(stops).catch(() => {});
  try {
    const [{ Map, Marker: Pin, NavigationControl, LngLatBounds }, style] = await Promise.all([
      loadMapLibre(),
      loadMapStyle(),
    ]);
    if (!element.value) return;

    const at = (p: Point): [number, number] => [p.lng, p.lat];
    const boundsOf = (points: Point[]) => {
      const bounds = new LngLatBounds();
      points.forEach((p) => bounds.extend(at(p)));
      return bounds;
    };
    // 길을 구경하는 지도는 많이 기울이고, 위치를 고르는 지도는 덜 기울여 누르기 쉽게 한다.
    const pitch = props.fitRoute ? 55 : 35;
    const map = new Map({
      container: element.value,
      style,
      pitch,
      bearing: BEARING,
      interactive: !props.preview,
      attributionControl: false,
      ...(props.fitRoute && props.points.length > 1
        ? { bounds: boundsOf(props.points), fitBoundsOptions: { padding: props.padding ?? 60 } }
        : { center: at(props.center), zoom: SPOT_ZOOM }),
    });
    dispose = () => map.remove();
    if (!props.preview)
      map.addControl(new NavigationControl({ visualizePitch: true }), "top-right");
    map.on("click", ({ lngLat }) => emit("select", { lat: lngLat.lat, lng: lngLat.lng }));

    // 스타일을 불러오기 전에 난 오류는 지도를 못 그린 것으로 본다.
    let loaded = false;
    map.on("error", () => {
      if (!loaded) failed.value = true;
    });

    map.on("load", () => {
      loaded = true;
      const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
      /** 주어진 곳이 모두 보이게 옮겨 간다. 움직임 줄이기를 켠 기기에서는 바로 옮긴다. */
      const fit = (points: Point[]) => {
        const duration = calm ? 0 : 1500;
        if (points.length > 1)
          map.fitBounds(boundsOf(points), {
            padding: props.padding ?? 60,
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
      const route = map.getSource<GeoJSONSource>("route")!;
      const pins: InstanceType<typeof Pin>[] = [];
      /** points의 순서대로, 그 장소의 핀 그림 */
      let faces: (HTMLElement | undefined)[] = [];
      const raise = () =>
        faces.forEach((face, index) => {
          if (!face) return;
          const on = index === props.highlight;
          // 작은 사진 핀은 저마다 조금씩 삐딱하다. 그 기울기는 지킨 채 크기만 바꾼다.
          face.style.transform = `rotate(${face.dataset.tilt ?? 0}deg) scale(${on ? 1.5 : 1})`;
          face.parentElement!.style.zIndex = on ? "2" : "";
        });
      let drawing = new AbortController();
      // 순서가 바뀌면 기존 핀과 선을 지우고 목록 번호로 다시 그린다.
      const draw = (points: Stop[]) => {
        drawing.abort();
        drawing = new AbortController();
        const { signal } = drawing;
        pins.splice(0).forEach((pin) => pin.remove());
        faces = [];
        const lines: {
          type: "Feature";
          properties: { color: string };
          geometry: { type: "LineString"; coordinates: number[][] };
        }[] = [];
        route.setData({ type: "FeatureCollection", features: lines });
        queueMicrotask(raise);
        for (const [day, stops] of byDay(points)) {
          const color = colors[day - 1] ?? colors[0]!;
          // 선은 도로를 따라 그린다. 도로 경로를 못 받으면 장소를 직선으로 잇는다.
          if (stops.length > 1)
            void roadPath(stops)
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
            const photo = props.photoPins && stop.imageUrl;
            const spring = "transition:transform .45s cubic-bezier(.34,1.56,.64,1)";
            let face: HTMLElement;
            if (!props.photoPins) {
              face = dot(
                `background:${color};color:white;border:2px solid white;width:32px;height:32px;box-shadow:0 1px 4px #0006;${spring}`,
                String(index + 1),
              );
            } else {
              // 사진 핀 지도에서는 핀이 지도에 붙여 둔 작은 즉석 사진이다. 종이 테두리에 종이테이프로 붙이고,
              // 사진이 없는 곳은 빈 인화지에 번호를 찍는다. 순서는 귀퉁이의 일차 색 도장으로 읽는다.
              face = document.createElement("span");
              face.dataset.tilt = String(((index + day) % 2 ? 1 : -1) * (3 + (index % 3)));
              face.style.cssText = `position:relative;display:block;width:46px;padding:3px 3px 10px;background:var(--color-surface);box-shadow:0 1px 2px rgb(28 28 30 / 30%),0 5px 12px rgb(28 28 30 / 28%);${spring}`;
              const print = document.createElement("span");
              print.style.cssText = photo
                ? `display:block;aspect-ratio:1;background:center/cover url("${stop.imageUrl}");filter:sepia(.18) saturate(.88)`
                : `display:grid;place-items:center;aspect-ratio:1;background:var(--color-bg-subtle);color:var(--color-text-secondary);font:700 19px/1 var(--font-display,serif)`;
              if (!photo) print.textContent = String(index + 1);
              const tape = document.createElement("span");
              tape.style.cssText =
                "position:absolute;top:-5px;left:50%;width:20px;height:9px;margin-left:-10px;background:rgb(217 165 90 / 70%);transform:rotate(-4deg)";
              face.append(print, tape);
              if (photo) {
                face.append(
                  dot(
                    `position:absolute;right:-6px;bottom:-6px;width:18px;height:18px;background:${color};color:var(--color-surface);font:700 11px/1 var(--font-display,serif);opacity:.92`,
                    String(index + 1),
                  ),
                );
                face.style.cursor = "pointer";
                face.style.pointerEvents = "auto";
              }
            }
            const position = points.indexOf(stop);
            faces[position] = face;
            if (photo)
              face.addEventListener("click", (event) => {
                event.stopPropagation();
                emit("stop", position);
              });
            // 지도가 핀의 자리를 옮기므로, 크기를 바꾸는 그림은 그 안에 따로 둔다.
            const pin = document.createElement("span");
            pin.append(face);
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

      const stopHighlight = watch(() => props.highlight, raise);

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

      // 가만히 있을 때 천천히 좌우로 돈다. 길을 옮기는 움직임이 끼어들면 그게 끝난 뒤 다시 돈다.
      let swing = 1;
      const sway = () => {
        if (!props.drift || calm) return;
        swing = -swing;
        map.easeTo({ bearing: BEARING + swing * 5, duration: 18000, easing: (t) => t });
      };
      map.on("moveend", sway);
      map.once("idle", () => {
        ready.value = true;
        sway();
      });
      dispose = () => {
        drawing.abort();
        stopPoints();
        stopHighlight();
        stopCenter();
        stopSpotlight();
        stopMarkers();
        stopSelection();
        map.remove();
      };
    });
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
