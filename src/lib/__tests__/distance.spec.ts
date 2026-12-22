import { expect, it } from "vite-plus/test";
import { distanceKm, formatDistance, routeKm } from "../distance";

const gumiStation = { lat: 36.1284, lng: 128.3308 };
const geumosan = { lat: 36.0937, lng: 128.3066 };

it("두 좌표 사이의 직선 거리를 구한다", () => {
  // 구미역에서 금오산까지 약 4.4km
  expect(distanceKm(gumiStation, geumosan)).toBeCloseTo(4.43, 1);
  expect(distanceKm(gumiStation, gumiStation)).toBe(0);
});

it("방문 순서대로 더하고, 한 곳 이하면 0이다", () => {
  expect(routeKm([])).toBe(0);
  expect(routeKm([gumiStation])).toBe(0);
  expect(routeKm([gumiStation, geumosan, gumiStation])).toBeCloseTo(8.86, 1);
});

it("1km 미만은 m, 그 이상은 km로 표시한다", () => {
  expect(formatDistance(0.234)).toBe("230m");
  expect(formatDistance(4.43)).toBe("4.4km");
});
