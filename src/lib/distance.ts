import type { Point } from "./kakaoMaps";

/** 두 좌표 사이의 직선 거리(km). 하버사인 공식. */
export function distanceKm(a: Point, b: Point) {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** 방문 순서대로 이은 거리(km). 장소가 한 곳 이하면 0. */
export function routeKm(points: Point[]) {
  return points.slice(1).reduce((sum, point, i) => sum + distanceKm(points[i]!, point), 0);
}

/** 1km 미만은 10m 단위, 그 이상은 소수 한 자리 km. */
export function formatDistance(km: number) {
  return km < 1 ? `${Math.round(km * 100) * 10}m` : `${km.toFixed(1)}km`;
}
