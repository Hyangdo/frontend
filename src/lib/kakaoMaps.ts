export interface Point {
  lat: number;
  lng: number;
}
export interface Stop extends Point {
  dayNo?: number;
  visitOrder?: number;
}
interface Coordinate {
  getLat(): number;
  getLng(): number;
}
interface Bounds {
  extend(point: Coordinate): void;
}
interface MapView {
  setBounds(bounds: Bounds): void;
  getCenter(): Coordinate;
  relayout(): void;
  setCenter(point: Coordinate): void;
}
export interface Pin {
  setMap(map: MapView | null): void;
}
interface Maps {
  load(callback: () => void): void;
  LatLngBounds: new () => Bounds;
  LatLng: new (lat: number, lng: number) => Coordinate;
  Map: new (element: HTMLElement, options: { center: Coordinate; level: number }) => MapView;
  Polyline: new (options: {
    map: MapView;
    path: Coordinate[];
    strokeColor: string;
    strokeWeight: number;
  }) => Pin;
  CustomOverlay: new (options: {
    map: MapView;
    position: Coordinate;
    content: string;
    yAnchor: number;
  }) => Pin;
  event: {
    addListener(
      map: MapView,
      event: "click",
      listener: (event: { latLng: Coordinate }) => void,
    ): void;
    removeListener(
      map: MapView,
      event: "click",
      listener: (event: { latLng: Coordinate }) => void,
    ): void;
  };
}

declare global {
  interface Window {
    kakao?: { maps?: Maps };
  }
}
let loading: Promise<Maps> | undefined;

// 여러 화면에서 같은 SDK를 공유하고 실패한 경우 다음 진입 때 다시 시도한다.
export function loadMaps(): Promise<Maps> {
  if (loading) return loading;
  const key = import.meta.env.VITE_KAKAO_MAP_APP_KEY?.trim();
  if (!key) return Promise.reject(new Error("카카오맵 JavaScript 키가 없습니다."));
  loading = new Promise<Maps>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      clearTimeout(timer);
      script.remove();
      reject(new Error("카카오맵 로딩 실패"));
    };
    const timer = setTimeout(fail, 15000);
    script.src =
      "https://dapi.kakao.com/v2/maps/sdk.js?autoload=false&appkey=" + encodeURIComponent(key);
    script.onerror = fail;
    script.onload = () => {
      const maps = window.kakao?.maps;
      if (!maps?.load) return fail();
      maps.load(() => {
        clearTimeout(timer);
        resolve(maps);
      });
    };
    document.head.append(script);
  }).catch((error: unknown) => {
    loading = undefined;
    throw error;
  });
  return loading;
}
