import type { Point } from "./kakaoMaps";

// 장소들을 순서대로 잇는 자동차 도로 경로. 키 없이 쓰는 OSRM 공개 시험 서버를 부른다.
// 시험 서버라 느리거나 막힐 수 있으니, 부르는 쪽은 실패하면 직선으로 둔다.
const OSRM = "https://router.project-osrm.org/route/v1/driving";

// 같은 구간은 다시 부르지 않는다. 길 만들기에서 장소를 하나 바꿔도 다른 일차는 그대로 쓴다.
const known = new Map<string, [number, number][]>();

/** 경로를 이루는 [경도, 위도] 목록을 돌려준다. 경로를 못 찾으면 던진다. */
export async function roadPath(stops: Point[], signal?: AbortSignal): Promise<[number, number][]> {
  const coordinates = stops.map((p) => `${p.lng},${p.lat}`).join(";");
  const cached = known.get(coordinates);
  if (cached) return cached;
  const response = await fetch(`${OSRM}/${coordinates}?overview=full&geometries=geojson`, {
    signal,
  });
  const body = (await response.json()) as {
    code: string;
    routes?: { geometry: { coordinates: [number, number][] } }[];
  };
  const path = body.routes?.[0]?.geometry.coordinates;
  if (body.code !== "Ok" || !path) throw new Error("도로 경로를 찾지 못했습니다.");
  known.set(coordinates, path);
  return path;
}
