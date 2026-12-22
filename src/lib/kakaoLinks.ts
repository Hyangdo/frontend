import type { Point } from "./kakaoMaps";

/** 카카오맵에서 그 장소까지 길찾기를 여는 주소. API 키 없이 링크만으로 열린다. */
export function kakaoRouteUrl(name: string, point: Point) {
  // 이름에 쉼표가 있으면 좌표와 섞이므로 뺀다.
  return `https://map.kakao.com/link/to/${encodeURIComponent(name.replace(/,/g, " "))},${point.lat},${point.lng}`;
}
