export interface Point {
  lat: number;
  lng: number;
}
interface Coordinate {
  lat(): number;
  lng(): number;
}
interface MapView {
  setCenter(point: Coordinate): void;
  destroy(): void;
}
export interface Pin {
  setMap(map: MapView | null): void;
}
interface Maps {
  LatLng: new (lat: number, lng: number) => Coordinate;
  Map: new (element: HTMLElement, options: { center: Coordinate; zoom: number }) => MapView;
  Marker: new (options: { map: MapView; position: Coordinate; icon: { content: string } }) => Pin;
  Event: {
    addListener(
      map: MapView,
      event: "click",
      listener: (event: { coord: Coordinate }) => void,
    ): unknown;
    removeListener(listener: unknown): void;
  };
}
declare global {
  interface Window {
    naver?: { maps: Maps };
    navermap_authFailure?: () => void;
  }
}
let loading: Promise<Maps> | undefined;
// 여러 화면이 같은 SDK를 공유한다. 비밀 키는 서버에서만 사용한다.
export function loadMaps(): Promise<Maps> {
  if (loading) return loading;
  const id = import.meta.env.VITE_NAVER_MAP_CLIENT_ID;
  if (!id) return Promise.reject(new Error("지도 키 없음"));
  loading = new Promise<Maps>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      clearTimeout(timer);
      script.remove();
      loading = undefined;
      reject(new Error("지도 로딩 실패"));
    };
    const timer = setTimeout(fail, 10000);
    window.navermap_authFailure = () => {
      fail();
      window.dispatchEvent(new Event("map-auth-error"));
    };
    script.src = "https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=" + encodeURIComponent(id);
    script.onerror = fail;
    script.onload = () => {
      clearTimeout(timer);
      if (window.naver?.maps) resolve(window.naver.maps);
      else fail();
    };
    document.head.append(script);
  });
  return loading;
}
