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
  /** 그 장소의 사진. 지도가 핀을 작은 사진으로 그릴 때 쓴다. */
  imageUrl?: string;
}
/** 카카오 장소 검색 결과 한 건. x는 경도, y는 위도다. */
interface PlaceDocument {
  place_name: string;
  address_name: string;
  road_address_name: string;
  x: string;
  y: string;
}
interface Coordinate {
  getLat(): number;
  getLng(): number;
}
interface Roadview {
  setPanoId(panoId: number, position: Coordinate): void;
  /** 사진을 찍은 자리 */
  getPosition(): Coordinate;
  /** pan은 바라보는 방향(북쪽이 0, 시계 방향), tilt는 위아래 각도 */
  setViewpoint(viewpoint: { pan: number; tilt: number; zoom: number }): void;
}
interface Maps {
  load(callback: () => void): void;
  event: { addListener(target: Roadview, event: "init", listener: () => void): void };
  LatLng: new (lat: number, lng: number) => Coordinate;
  /** 거리 사진(로드뷰). 파노라마 ID와 그 좌표를 주면 그 자리의 사진을 보여준다. */
  Roadview: new (element: HTMLElement) => Roadview;
  RoadviewClient: new () => {
    /** 반경(m) 안에서 가장 가까운 파노라마 ID. 없으면 null. */
    getNearestPanoId(
      position: Coordinate,
      radius: number,
      callback: (panoId: number | null) => void,
    ): void;
  };
  services: {
    Places: new () => {
      keywordSearch(
        keyword: string,
        callback: (data: PlaceDocument[], status: "OK" | "ZERO_RESULT" | "ERROR") => void,
        options?: { size?: number },
      ): void;
    };
  };
}

declare global {
  interface Window {
    kakao?: { maps?: Maps };
  }
}
let loading: Promise<Maps> | undefined;

// 지도는 BaseMap(MapLibre)이 그린다. 카카오 SDK는 장소 검색(services)과 거리 보기(로드뷰)에 쓴다.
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
