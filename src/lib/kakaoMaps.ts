export interface Point {
  lat: number;
  lng: number;
}
/** 이름이 보이고 누를 수 있는 핀 */
export interface Marker extends Point {
  key: number;
  label: string;
  active?: boolean;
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
  /** 가까우면 부드럽게, 멀면 바로 옮긴다. */
  panTo(point: Coordinate): void;
  /** 숫자가 작을수록 확대된다. */
  setLevel(level: number, options?: { animate?: boolean }): void;
}
export interface Pin {
  setMap(map: MapView | null): void;
}
/** 카카오 장소 검색 결과 한 건. x는 경도, y는 위도다. */
interface PlaceDocument {
  place_name: string;
  address_name: string;
  road_address_name: string;
  x: string;
  y: string;
}
interface Maps {
  load(callback: () => void): void;
  services: {
    Places: new () => {
      keywordSearch(
        keyword: string,
        callback: (data: PlaceDocument[], status: "OK" | "ZERO_RESULT" | "ERROR") => void,
        options?: { size?: number },
      ): void;
    };
  };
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
    content: string | HTMLElement;
    yAnchor: number;
    /** true면 핀을 눌러도 지도의 click이 생기지 않는다. */
    clickable?: boolean;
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
      "https://dapi.kakao.com/v2/maps/sdk.js?autoload=false&libraries=services&appkey=" +
      encodeURIComponent(key);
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

export interface PlaceResult extends Point {
  name: string;
  address: string;
}

/** 장소 이름으로 검색한다. 결과가 없으면 빈 배열, SDK나 검색이 실패하면 예외. */
export async function searchPlaces(keyword: string, size = 5): Promise<PlaceResult[]> {
  const maps = await loadMaps();
  return new Promise((resolve, reject) => {
    new maps.services.Places().keywordSearch(
      keyword,
      (data, status) => {
        if (status === "ERROR") return reject(new Error("장소 검색 실패"));
        resolve(
          (status === "OK" ? data : []).map((d) => ({
            name: d.place_name,
            address: d.road_address_name || d.address_name,
            lat: Number(d.y),
            lng: Number(d.x),
          })),
        );
      },
      { size },
    );
  });
}
