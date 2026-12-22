// 지도 하나를 앱 전체에서 돌려 쓴다. 지도가 나오는 화면은 한 번에 하나라서, 처음 한 번만 지도 엔진을 띄우고
// 화면마다 빌려 갔다가 돌려준다. 화면을 오갈 때마다 WebGL과 스타일을 새로 준비하지 않으므로 지도가 바로 뜬다.
// 화면마다 다른 설정(기울기, 조작, 핀, 경로)은 빌려 간 쪽(BaseMap)이 맞추고 돌려줄 때 치운다.
import type { Map as MapLibreMap } from "maplibre-gl";
import { loadMapLibre } from "@/lib/maplibre";
import { loadMapStyle } from "@/lib/mapStyle";

export interface SharedMap {
  lib: Awaited<ReturnType<typeof loadMapLibre>>;
  map: MapLibreMap;
  /** 지도가 그려지는 칸. 빌려 간 쪽이 자기 자리에 옮겨 붙인다. */
  element: HTMLDivElement;
  /** 스타일을 읽어 들이면(타일은 아직일 수 있다) 풀린다. 그 전에 오류가 나면 거부된다. */
  loaded: Promise<void>;
  /** 한 번이라도 화면에 다 그려 보였는지. 그 뒤로는 빌리는 즉시 보여준다. */
  shown: boolean;
}

let shared: Promise<SharedMap> | undefined;
let parking: HTMLDivElement | undefined;

/** 쓰지 않는 동안 지도를 화면 밖 보관함에 둔다. */
export function parkMap(element: HTMLElement) {
  if (!parking) {
    parking = document.createElement("div");
    parking.setAttribute("aria-hidden", "true");
    parking.style.cssText =
      "position:fixed;left:-10000px;top:0;width:800px;height:600px;visibility:hidden;pointer-events:none";
    document.body.append(parking);
  }
  parking.append(element);
}

/** 지도를 빌린다. 처음이면 만든다. 만들다 실패하면 다음에 다시 만든다. */
export function borrowMap() {
  shared ??= (async () => {
    const [lib, style] = await Promise.all([loadMapLibre(), loadMapStyle()]);
    const element = document.createElement("div");
    element.style.cssText = "width:100%;height:100%";
    parkMap(element);
    const map = new lib.Map({
      container: element,
      style,
      attributionControl: false,
      // 여러 화면과 지역을 오가므로, 다 그린 타일을 메모리에 붙들어 돌아올 때 바로 그린다.
      // 홈의 길 셋을 한 바퀴 돌고 다른 화면을 들러도 소스마다 70장 남짓이라, 그 세 배쯤을 상한으로 둔다.
      maxTileCacheSize: 200,
      // 그리는 해상도는 최대 2배. 3배 화면 휴대폰에서 그릴 점이 절반 가까이 줄고, 지도는 눈에 띄게 흐려지지 않는다.
      pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
    });
    const loaded = new Promise<void>((resolve, reject) => {
      let done = false;
      // 타일까지 다 그린 load를 기다리지 않는다. 스타일만 준비되면 핀과 경로를 얹기 시작한다.
      map.once("style.load", () => {
        done = true;
        resolve();
      });
      // 스타일을 불러오기 전에 난 오류는 지도를 못 그린 것으로 본다.
      map.on("error", (event) => {
        if (!done) reject(event);
      });
    });
    loaded.catch(() => {
      map.remove();
      element.remove();
      shared = undefined;
    });
    return { lib, map, element, loaded, shown: false };
  })();
  shared.catch(() => {
    shared = undefined;
  });
  return shared;
}
