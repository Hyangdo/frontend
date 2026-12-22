<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import type { GeoJSONSource } from "maplibre-gl";
import type { Stop } from "@/lib/kakaoMaps";
import { loadMapLibre } from "@/lib/maplibre";
import { roadPath } from "@/lib/roadRoute";

// 미리 보기용 3D 길 지도. 조작할 수 없다. 기울어진 지도에 입체 건물과 일차별 도로 경로를 보여준다.
// 지도 그림은 OpenFreeMap(오픈스트리트맵)이다. 장소를 고르거나 찾는 화면은 KakaoMap을 쓴다.
// 길(points)이 바뀌면 지도는 그대로 두고 경로만 다시 그린 뒤 그 길로 옮겨 간다.
const props = defineProps<{ points: Stop[] }>();

const STYLE = "https://tiles.openfreemap.org/styles/liberty";
// 키 없이 쓰는 공개 고도 타일(AWS Open Data의 Mapzen Terrain Tiles)
const DEM_TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";
const PITCH = 55;
const BEARING = -15;
/** #rrggbb 두 색을 섞는다. t가 클수록 b에 가깝다. */
function mix(a: string, b: string, t: number) {
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const blend = (i: number) => Math.round(channel(a, i) * (1 - t) + channel(b, i) * t);
  return `rgb(${blend(0)}, ${blend(1)}, ${blend(2)})`;
}

const element = ref<HTMLDivElement>();
const failed = ref(false);
/** 색을 입히고 첫 지도 그림까지 그린 뒤에 지도를 드러낸다. */
const ready = ref(false);
let dispose = () => {};

onMounted(async () => {
  try {
    const { Map, Marker, LngLatBounds } = await loadMapLibre();
    const first = props.points[0];
    if (!element.value || !first) return;

    const bounds = new LngLatBounds();
    props.points.forEach((p) => bounds.extend([p.lng, p.lat]));
    const map = new Map({
      container: element.value,
      style: STYLE,
      pitch: PITCH,
      bearing: BEARING,
      // 미리 보기 그림으로만 쓴다. 끌거나 확대할 수 없고, 지도 위에 단추를 두지 않는다.
      interactive: false,
      attributionControl: false,
      ...(props.points.length > 1
        ? { bounds, fitBoundsOptions: { padding: 60 } }
        : { center: [first.lng, first.lat], zoom: 14 }),
    });
    dispose = () => map.remove();
    // 스타일을 불러오기 전에 난 오류는 지도를 못 그린 것으로 본다.
    let loaded = false;
    map.on("error", () => {
      if (!loaded) failed.value = true;
    });

    map.on("load", () => {
      loaded = true;
      // 지명은 영문 병기 대신 현지 이름(한글)만 보여준다.
      for (const layer of map.getStyle().layers) {
        if (layer.type !== "symbol") continue;
        if (JSON.stringify(layer.layout?.["text-field"] ?? "").includes("name:latin"))
          map.setLayoutProperty(layer.id, "text-field", ["get", "name"]);
      }

      // 지도 색을 사이트 색(tokens.css)에 맞춘다. 레이어 이름으로 종류를 가려 색만 바꾼다.
      const css = getComputedStyle(document.documentElement);
      const token = (name: string) => css.getPropertyValue(name).trim();
      const land = token("--color-bg");
      const surface = token("--color-surface");
      const line = token("--color-border");
      const strong = token("--color-border-strong");
      const water = mix(token("--color-info-bg"), token("--color-info"), 0.15);
      const mainRoad = mix(surface, token("--color-selected-border"), 0.3);
      const paint = (
        id: string,
        property: Parameters<typeof map.setPaintProperty>[1],
        color: string,
      ) => map.setPaintProperty(id, property, color);
      for (const { id, type } of map.getStyle().layers) {
        if (type === "raster") map.setLayoutProperty(id, "visibility", "none");
        else if (type === "background") paint(id, "background-color", land);
        else if (type === "fill-extrusion") paint(id, "fill-extrusion-color", line);
        else if (type === "symbol") {
          paint(
            id,
            "text-color",
            token(id.startsWith("water") ? "--color-info" : "--color-text-secondary"),
          );
          paint(id, "text-halo-color", surface);
        } else if (type === "fill") {
          if (id === "water") paint(id, "fill-color", water);
          else if (/park|wood|grass|pitch|track|wetland/.test(id))
            paint(id, "fill-color", token("--color-success-bg"));
          else if (id === "building") paint(id, "fill-color", line);
          else paint(id, "fill-color", token("--color-bg-subtle"));
          if (id === "park" || id === "building") paint(id, "fill-outline-color", strong);
        } else if (type === "line") {
          if (id.startsWith("waterway")) paint(id, "line-color", water);
          else if (/rail|boundary/.test(id)) paint(id, "line-color", strong);
          else if (/casing|park_outline/.test(id)) paint(id, "line-color", line);
          else if (/motorway|trunk|primary|secondary|link/.test(id))
            paint(id, "line-color", mainRoad);
          else paint(id, "line-color", surface);
        }
      }

      // 산과 계곡이 솟아 보이게 고도 자료를 얹는다. 음영은 지명 아래에 깐다.
      const dem = {
        type: "raster-dem" as const,
        tiles: [DEM_TILES],
        tileSize: 256,
        encoding: "terrarium" as const,
        maxzoom: 13,
      };
      map.addSource("terrain", dem);
      map.addSource("hillshade", dem);
      map.setTerrain({ source: "terrain", exaggeration: 1.5 });
      map.addLayer(
        {
          id: "hillshade",
          type: "hillshade",
          source: "hillshade",
          paint: {
            "hillshade-exaggeration": 0.35,
            "hillshade-shadow-color": token("--color-text-muted"),
            "hillshade-highlight-color": surface,
            "hillshade-accent-color": strong,
          },
        },
        map.getStyle().layers.find((layer) => layer.type === "symbol")?.id,
      );

      // 일차별 색은 main.css의 --pin-1 ~ --pin-7을 따른다. 변수를 못 읽으면 기본값을 쓴다.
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
      const pins: InstanceType<typeof Marker>[] = [];
      let drawing = new AbortController();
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
              .catch(() => stops.map((p) => [p.lng, p.lat]))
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
            const pin = document.createElement("span");
            pin.textContent = String(index + 1);
            pin.style.cssText = `display:grid;place-items:center;background:${color};color:white;border:2px solid white;border-radius:50%;width:32px;height:32px;box-shadow:0 1px 4px #0006`;
            pins.push(new Marker({ element: pin }).setLngLat([stop.lng, stop.lat]).addTo(map));
          });
        }
      };
      draw(props.points);
      map.once("idle", () => {
        ready.value = true;
      });

      // 길이 바뀌면 지도를 새로 만들지 않고 그 길로 날아간다. 움직임 줄이기를 켠 기기에서는 바로 옮긴다.
      const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
      const stop = watch(
        () => props.points,
        (points) => {
          const start = points[0];
          if (!start) return;
          draw(points);
          const duration = calm ? 0 : 1500;
          if (points.length > 1) {
            const next = new LngLatBounds();
            points.forEach((p) => next.extend([p.lng, p.lat]));
            map.fitBounds(next, { padding: 60, pitch: PITCH, bearing: BEARING, duration });
          } else {
            map.flyTo({ center: [start.lng, start.lat], zoom: 14, duration });
          }
        },
      );
      dispose = () => {
        drawing.abort();
        stop();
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
    <div ref="element" class="map" :class="{ ready }" aria-label="추천 길 3D 지도"></div>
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
