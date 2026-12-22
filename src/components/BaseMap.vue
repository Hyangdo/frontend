<script lang="ts">
// 앱을 켠 동안 미리 받으러 다녀온 길과, 전국 저해상도 타일을 받았는지. 지도를 돌려 쓰므로 한 번이면 된다.
const warmedRoutes = new Set<string>();
let overviewFetched = false;
</script>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import type { GeoJSONSource, IControl, MapEventType } from "maplibre-gl";
import type { Marker, Point, Stop } from "@/lib/kakaoMaps";
import { loadMapStyle } from "@/lib/mapStyle";
import { borrowMap, parkMap } from "@/lib/sharedMap";
import { roadPath } from "@/lib/roadRoute";
import { prefetchKoreaOverview } from "@/lib/prefetchTiles";
import { thumbOf } from "@/lib/coursePhotos";
import MapLoading from "@/components/MapLoading.vue";

// 모든 화면이 쓰는 3D 지도. 기울어진 지도에 지형과 일차별 도로 경로를 보여준다.
// 지도 그림과 색은 lib/mapStyle이 정한다. 장소 검색은 카카오(lib/kakaoMaps)를 쓴다.
// 지도 엔진은 앱 전체에서 하나를 돌려 쓴다(lib/sharedMap). 화면에 올라오면 빌려서 이 화면에 맞게 맞추고,
// 내려가면 핀·경로·이벤트를 모두 치우고 돌려준다.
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
  /** 곧 옮겨 갈 다른 길들. 첫 화면을 그린 뒤 보이지 않는 지도로 한 번씩 다녀와 그 자리의 타일을 미리 받아 둔다. */
  prefetch?: Point[][];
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
/** 지도가 다 드러난 뒤. 그때까지 로딩 밑그림을 지도 밑에 깔아 둔다(드러나는 0.6초 + 여유). */
const revealed = ref(false);
watch(ready, (now) => {
  if (now) setTimeout(() => (revealed.value = true), 800);
});
/** 0.3초 안에 준비되면 로딩 표시를 아예 띄우지 않는다. */
const slow = ref(false);
/** 이미 한 번 보인 지도를 다시 빌렸을 때는 바로 보인다. */
const instant = ref(false);
/** 새 자리를 다 그리기 전. 빈 바탕에 핀만 떠 보이지 않게 그동안 핀을 숨긴다. */
const settling = ref(false);
let dispose = () => {};
let unmounted = false;

onMounted(async () => {
  // 도로 경로는 지도가 뜨기를 기다리지 않고 먼저 부른다. 결과는 roadPath가 기억해 둔다.
  for (const stops of byDay(props.points).values())
    if (stops.length > 1) roadPath(stops).catch(() => {});
  const slowTimer = setTimeout(() => (slow.value = true), 300);
  try {
    const shared = await borrowMap();
    if (unmounted || !element.value) return void clearTimeout(slowTimer);
    const { map, lib } = shared;
    const { Map, Marker: Pin, NavigationControl, LngLatBounds } = lib;

    const at = (p: Point): [number, number] => [p.lng, p.lat];
    const boundsOf = (points: Point[]) => {
      const bounds = new LngLatBounds();
      points.forEach((p) => bounds.extend(at(p)));
      return bounds;
    };
    // 이 화면에서 지도에 단 이벤트. 돌려줄 때 하나도 남기지 않고 뗀다.
    const listeners: [keyof MapEventType, (event: never) => void][] = [];
    const on = <T extends keyof MapEventType>(
      type: T,
      handler: (event: MapEventType[T]) => void,
    ) => {
      map.on(type, handler);
      listeners.push([type, handler as (event: never) => void]);
    };
    let control: IControl | undefined;
    let release = () => {};
    dispose = () => release();

    // 지도를 이 화면 자리로 옮겨 붙이고 크기를 다시 잰다.
    element.value.append(shared.element);
    map.resize();
    // 길을 구경하는 지도는 많이 기울이고, 위치를 고르는 지도는 덜 기울여 누르기 쉽게 한다.
    const pitch = props.fitRoute ? 55 : 35;
    // 처음 자리로 순간이동한다(앞 화면의 자리에서 날아오지 않게).
    const start =
      props.fitRoute && props.points.length > 1
        ? map.cameraForBounds(boundsOf(props.points), {
            padding: props.padding ?? 60,
            bearing: BEARING,
          })
        : undefined;
    map.jumpTo({
      center: at(props.center),
      zoom: SPOT_ZOOM,
      ...start,
      pitch,
      bearing: BEARING,
    });
    // 미리 보기 지도는 끌거나 확대하지 못하게, 나머지는 할 수 있게.
    for (const handler of [
      map.dragPan,
      map.dragRotate,
      map.scrollZoom,
      map.boxZoom,
      map.doubleClickZoom,
      map.keyboard,
      map.touchZoomRotate,
      map.touchPitch,
    ])
      if (props.preview) handler.disable();
      else handler.enable();
    if (!props.preview) {
      control = new NavigationControl({ visualizePitch: true });
      map.addControl(control, "top-right");
    }
    on("click", ({ lngLat }) => emit("select", { lat: lngLat.lat, lng: lngLat.lng }));
    release = () => {
      map.stop();
      for (const [type, handler] of listeners) map.off(type, handler);
      if (control) map.removeControl(control);
      parkMap(shared.element);
    };

    // 스타일을 불러오기 전에 난 오류는 지도를 못 그린 것으로 본다.
    shared.loaded.catch(() => (failed.value = true));
    void shared.loaded.then(() => {
      if (unmounted) return;
      // 이미 한 번 보인 지도면 바로 보여준다. 새 자리의 타일은 지도가 서서히 채워 넣는다.
      // 다만 빈 바탕에 핀만 떠 보이면 깨져 보이므로, 핀은 다 그리면(늦어도 0.6초 뒤) 드러낸다.
      // 평면 지도(땅·물·길·지명)가 그려지면 곧바로 지도와 핀을 보여준다. 산의 높이(고도 타일)는
      // 보이는 채로 솟아오른다. 먼 산까지 다 그리는 idle을 기다리면 처음 지도가 1초쯤 늦게 뜬다.
      const vectors = Object.entries(map.getStyle().sources)
        .filter(([, source]) => source.type === "vector")
        .map(([id]) => id);
      const flat = () => vectors.every((id) => map.isSourceLoaded(id));
      const reveal = () => {
        if (unmounted) return;
        clearTimeout(slowTimer);
        ready.value = true;
        settling.value = false;
        shared.shown = true;
      };
      const onData = () => {
        if (!settling.value && ready.value) return;
        if (flat()) reveal();
      };
      on("sourcedata", onData);
      if (shared.shown) {
        // 이미 한 번 보인 지도는 바로 보이고, 핀만 평면 지도가 그려질 때까지(늦어도 0.6초) 숨긴다.
        clearTimeout(slowTimer);
        instant.value = true;
        ready.value = true;
        settling.value = true;
        setTimeout(reveal, 600);
      } else
        // 아주 느린 망에서도 1.2초가 지나면 보이기 시작한다. 남은 타일은 보이는 채로 채운다.
        setTimeout(() => {
          if (!ready.value) reveal();
        }, 1200);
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

      // 경로 선 레이어는 지도에 한 번만 만들고, 화면마다 내용만 바꾼다.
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
              // 핀은 46px라 원본 대신 작은 판 사진을 쓴다. 작은 판이 없으면 원본으로 바꾼다.
              const print = document.createElement(photo ? "img" : "span");
              print.style.cssText = photo
                ? `display:block;width:100%;aspect-ratio:1;object-fit:cover;filter:sepia(.18) saturate(.88)`
                : `display:grid;place-items:center;aspect-ratio:1;background:var(--color-bg-subtle);color:var(--color-text-secondary);font:700 19px/1 var(--font-display,serif)`;
              if (photo && print instanceof HTMLImageElement) {
                print.alt = "";
                print.decoding = "async";
                print.draggable = false;
                print.src = thumbOf(stop.imageUrl!);
                print.onerror = () => {
                  print.onerror = null;
                  print.src = stop.imageUrl!;
                };
              } else print.textContent = String(index + 1);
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

      // 곧 옮겨 갈 길들의 지도·고도 타일을 미리 받는다. 같은 크기의 보이지 않는 지도를 띄워 그 길들로
      // 한 번씩 순간이동해 다 그릴 때까지 기다린다. 지도가 실제로 쓰는 타일을 그대로 받으므로 브라우저 캐시에 남아,
      // 보이는 지도가 날아갈 때 네트워크를 기다리지 않는다. 다 다녀오면 지운다.
      let warming = false;
      let ghost: InstanceType<typeof Map> | undefined;
      const warm = async (routes: Point[][]) => {
        warming = true;
        // 아직 다녀오지 않은 길이 있을 때만 보이지 않는 지도를 띄운다.
        if (routes.length) {
          const box = document.createElement("div");
          box.style.cssText = "position:absolute;inset:0;z-index:-1;opacity:0;pointer-events:none";
          element.value!.parentElement!.append(box);
          ghost = new Map({
            container: box,
            style: await loadMapStyle(),
            pitch,
            bearing: BEARING,
            interactive: false,
            attributionControl: false,
          });
          // 타일 하나가 끝내 안 와도 다음 길로 넘어가게 길마다 8초까지만 기다린다.
          const settle = (target: InstanceType<typeof Map>, event: "load" | "idle") =>
            new Promise<void>((resolve) => {
              target.once(event, () => resolve());
              setTimeout(resolve, 8000);
            });
          await settle(ghost, "load");
          // 지도는 길을 옮길 때 두 길이 다 보이는 자리보다 조금 더 멀리 물러났다가 다가간다(바다를 건너는 비행).
          // 그 길목의 타일이 비어 바다에 빈 칸이 보이지 않게, 넘어가는 순서대로 비행 경로를 촘촘히 따라 들른다:
          // 출발지 → 두 길이 다 보이는 자리(와 한 단계 더 멀리) → 도착지 사이를 각각 세 토막으로.
          // 마지막에는 지금 길로 돌아오는 길목까지(지금 길 자리는 이미 그려져 있어 들르지 않는다).
          const cameraOf = (points: Point[]) => {
            const camera = ghost!.cameraForBounds(boundsOf(points), {
              padding: props.padding ?? 60,
              bearing: BEARING,
            });
            if (!camera?.center || camera.zoom === undefined) return undefined;
            const { lng, lat } = camera.center as { lng: number; lat: number };
            return { lng, lat, zoom: camera.zoom };
          };
          type View = NonNullable<ReturnType<typeof cameraOf>>;
          const between = (a: View, b: View, t: number): View => ({
            lng: a.lng + (b.lng - a.lng) * t,
            lat: a.lat + (b.lat - a.lat) * t,
            zoom: a.zoom + (b.zoom - a.zoom) * t,
          });
          const stops = [props.points, ...routes, props.points];
          const views: View[] = [];
          stops.slice(1).forEach((next, i) => {
            const from = cameraOf(stops[i]!);
            const over = cameraOf([...stops[i]!, ...next]);
            const to = cameraOf(next);
            if (!from || !over || !to) return;
            const far = { ...over, zoom: over.zoom - 0.7 };
            views.push(between(from, over, 1 / 3), between(from, over, 2 / 3), over, far);
            views.push(between(over, to, 1 / 3), between(over, to, 2 / 3));
            if (i < stops.length - 2) views.push(to);
          });
          for (const view of views) {
            if (!warming) break;
            ghost.jumpTo({
              center: [view.lng, view.lat],
              zoom: view.zoom,
              bearing: BEARING,
              pitch,
            });
            await settle(ghost, "idle");
          }
          ghost?.remove();
          ghost = undefined;
          box.remove();
        }
        // 이어서 대한민국 전체의 멀리서 본 타일을 받아 둔다. 어느 지역 사이를 날아가든 먼 곳과 길목이 바로 그려진다.
        if (!warming || overviewFetched) return;
        overviewFetched = true;
        const sources = Object.keys(map.getStyle().sources).flatMap((id) => {
          const source = map.getSource(id) as
            | { type: string; tiles?: string[]; minzoom: number; maxzoom: number }
            | undefined;
          // 그리는 데 쓰는 지도·고도 타일만. 숨긴 그림 타일은 받지 않는다.
          return source && /^(vector|raster-dem)$/.test(source.type) && source.tiles?.[0]
            ? [{ template: source.tiles[0], minzoom: source.minzoom, maxzoom: source.maxzoom }]
            : [];
        });
        await prefetchKoreaOverview(sources, overview.signal);
        // 화면을 떠나 중간에 끊겼으면 다음에 다시 받는다.
        if (overview.signal.aborted) overviewFetched = false;
      };
      const overview = new AbortController();
      // 이 자리를 다 그리면 드러낸다. 돌려 쓰는 지도라 타일이 이미 있으면 곧바로다.
      // 천천히 돌기는 다 그린 뒤에 시작한다. 먼저 돌기 시작하면 지도가 계속 움직여 '다 그렸다'가 오지 않는다.
      map.once("idle", () => {
        if (unmounted) return;
        reveal();
        on("moveend", sway);
        sway();
        // 이미 다녀온 길은 다시 가지 않는다.
        const key = (points: Point[]) => points.map((p) => [p.lat, p.lng].join()).join(";");
        const routes = (props.prefetch ?? []).filter((points) => !warmedRoutes.has(key(points)));
        if (routes.length || (props.prefetch?.length && !overviewFetched)) {
          routes.forEach((points) => warmedRoutes.add(key(points)));
          void warm(routes);
        }
      });
      // 돌려 쓰는 지도가 이미 다 그려져 있어도 '다 그렸다'가 다시 오도록 한 번 더 그린다.
      map.triggerRepaint();
      // 돌려줄 때: 지켜보기를 멈추고(선택·강조 핀은 여기서 지워진다), 남은 핀과 경로를 치우고, 지도를 돌려준다.
      dispose = () => {
        drawing.abort();
        stopPoints();
        stopHighlight();
        stopCenter();
        stopSpotlight();
        stopMarkers();
        stopSelection();
        warming = false;
        overview.abort();
        ghost?.remove();
        ghost = undefined;
        pins.splice(0).forEach((pin) => pin.remove());
        markerPins.splice(0).forEach((pin) => pin.remove());
        route.setData({ type: "FeatureCollection", features: [] });
        release();
      };
    });
  } catch {
    failed.value = true;
  }
});

onBeforeUnmount(() => {
  unmounted = true;
  dispose();
});
</script>

<template>
  <p v-if="failed" role="status">지도를 불러오지 못했습니다. 네트워크를 확인해 주세요.</p>
  <div v-else class="frame">
    <MapLoading v-if="!revealed && slow" />
    <div
      ref="element"
      class="map"
      :class="{ ready, instant, settling, preview }"
      aria-label="방문 순서 지도"
    ></div>
  </div>
</template>

<style scoped>
.frame {
  position: relative;
  height: var(--map-height, 340px);
  overflow: hidden;
  background: var(--color-bg-subtle);
}
/* 준비될 때까지 숨겼다가, 밑에 깔린 로딩 밑그림 위로 서서히 드러낸다 */
.map {
  position: relative;
  height: 100%;
  opacity: 0;
  transition: opacity 0.6s ease;
}
.map.ready {
  opacity: 1;
}
.map.instant {
  transition: none;
}
/* 핀은 지도 엔진이 그리는 칸 밖의 요소라 여기서 숨겼다 드러낸다.
   엔진이 가려진 핀의 opacity를 직접 바꾸므로, 겹치지 않게 filter로 숨긴다. */
.map :deep(.maplibregl-marker) {
  transition: filter 0.2s ease;
}
.map.settling :deep(.maplibregl-marker) {
  filter: opacity(0);
}
/* 미리 보기 지도는 끌거나 움직일 수 없으니 잡는 손 모양 대신 기본 화살표를 보인다. 누를 수 있는 사진 핀은 그대로 손가락 */
.map.preview :deep(.maplibregl-canvas-container) {
  cursor: default;
}
/* 확대·축소·나침반 단추: 둥근 흰 상자 대신 다른 버튼과 같은 각진 먹선 네모 */
.map :deep(.maplibregl-ctrl-group) {
  border: 1px solid var(--color-rule);
  border-radius: 0;
  background: var(--color-bg);
  box-shadow: none;
}
.map :deep(.maplibregl-ctrl-group button) {
  border-radius: 0;
}
.map :deep(.maplibregl-ctrl-group button + button) {
  border-top: 1px solid var(--color-rule);
}
</style>
