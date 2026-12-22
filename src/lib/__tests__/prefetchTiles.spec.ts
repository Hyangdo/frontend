import { expect, it } from "vite-plus/test";
import { koreaOverviewTiles, tilesInBounds } from "@/lib/prefetchTiles";

it("경위도 범위를 덮는 타일 번호를 구한다", () => {
  // 부산(129.07, 35.18)은 z8에서 x 219, y 101
  expect(tilesInBounds({ west: 129, east: 129.1, south: 35.1, north: 35.2 }, 8)).toEqual([
    { z: 8, x: 219, y: 101 },
  ]);
});

it("대한민국과 둘레 바다를 z5~z8로 덮고, 소스의 확대 범위를 넘지 않는다", () => {
  const tiles = koreaOverviewTiles();
  expect([...new Set(tiles.map((t) => t.z))]).toEqual([5, 6, 7, 8]);
  // 제주(126.5, 33.4)와 독도(131.87, 37.24)가 z8 범위에 든다.
  expect(tiles).toContainEqual({ z: 8, x: 217, y: 103 });
  expect(tiles).toContainEqual({ z: 8, x: 221, y: 99 });
  expect(tiles.length).toBeLessThan(140);

  expect(Math.max(...koreaOverviewTiles(0, 6).map((t) => t.z))).toBe(6);
});
