import type { Point } from "./kakaoMaps";

// 장소들을 순서대로 잇는 자동차 도로 경로. 키 없이 쓰는 OSRM 공개 시험 서버를 부른다.
// 시험 서버라 느리거나 막힐 수 있으니, 부르는 쪽은 실패하면 직선으로 둔다.
const OSRM = "https://router.project-osrm.org/route/v1/driving";

// 같은 구간은 다시 부르지 않는다. 받는 중인 요청도 함께 쓴다.
// 길 만들기에서 장소를 하나 바꿔도 다른 일차는 그대로 쓰고, 지도가 뜨기 전에 미리 불러 둘 수 있다.
const known = new Map<string, Promise<[number, number][]>>();

/** 경로를 이루는 [경도, 위도] 목록을 돌려준다. 경로를 못 찾으면 던진다. */
export function roadPath(stops: Point[]): Promise<[number, number][]> {
  const coordinates = stops.map((p) => `${p.lng},${p.lat}`).join(";");
  let path = known.get(coordinates);
  if (!path) {
    path = request(coordinates);
    known.set(coordinates, path);
    // 실패한 구간은 다음에 다시 시도한다.
    path.catch(() => known.delete(coordinates));
  }
  return path;
}

async function request(coordinates: string) {
  // 같은 장소를 잇는 도로 경로는 바뀌지 않는다. 서버가 캐시 지시를 주지 않아도 브라우저에 남은 응답을 그대로 쓴다.
  // 시험 서버가 느려(0.4~1초) 다시 찾은 길의 경로 선이 늦게 그려지던 것을 없앤다.
  const response = await fetch(`${OSRM}/${coordinates}?overview=full&geometries=geojson`, {
    cache: "force-cache",
  });
  const body = (await response.json()) as {
    code: string;
    routes?: { geometry: { coordinates: [number, number][] } }[];
  };
  const path = body.routes?.[0]?.geometry.coordinates;
  if (body.code !== "Ok" || !path) throw new Error("도로 경로를 찾지 못했습니다.");
  return path;
}
