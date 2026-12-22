import { afterEach, expect, it, vi } from "vite-plus/test";
import { roadPath } from "../roadRoute";

afterEach(() => vi.unstubAllGlobals());

const stops = [
  { lat: 33.45, lng: 126.94 },
  { lat: 33.51, lng: 126.52 },
];

it("장소를 경도,위도 순서로 이어 부르고 경로 좌표를 돌려준다", async () => {
  const path = [
    [126.94, 33.45],
    [126.7, 33.5],
    [126.52, 33.51],
  ];
  const fetch = vi.fn().mockResolvedValue({
    json: async () => ({ code: "Ok", routes: [{ geometry: { coordinates: path } }] }),
  });
  vi.stubGlobal("fetch", fetch);

  await expect(roadPath(stops)).resolves.toEqual(path);
  expect(fetch.mock.calls[0]![0]).toContain("/126.94,33.45;126.52,33.51?");

  // 같은 구간은 다시 부르지 않는다.
  await expect(roadPath(stops)).resolves.toEqual(path);
  expect(fetch).toHaveBeenCalledOnce();
});

it("경로를 못 찾으면 던지고, 다음에 다시 부른다", async () => {
  const fetch = vi.fn().mockResolvedValue({ json: async () => ({ code: "NoRoute" }) });
  vi.stubGlobal("fetch", fetch);
  const back = [stops[1]!, stops[0]!];
  await expect(roadPath(back)).rejects.toThrow();

  // 실패한 구간은 기억하지 않고 다시 부른다.
  await expect(roadPath(back)).rejects.toThrow();
  expect(fetch).toHaveBeenCalledTimes(2);
});
