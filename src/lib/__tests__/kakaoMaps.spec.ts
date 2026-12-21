import { afterEach, it, expect, vi } from "vite-plus/test";
import { loadMaps } from "../kakaoMaps";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  document.querySelectorAll('script[src*="dapi.kakao.com"]').forEach((script) => script.remove());
});

it("키가 없으면 외부 요청을 보내지 않는다", async () => {
  vi.stubEnv("VITE_KAKAO_MAP_APP_KEY", "");
  await expect(loadMaps()).rejects.toThrow("JavaScript 키");
  expect(document.querySelector('script[src*="dapi.kakao.com"]')).toBeNull();
});

it("동시 호출은 SDK를 공유하고, 실패 후 재시도하면 초기화 완료를 기다린다", async () => {
  vi.stubEnv("VITE_KAKAO_MAP_APP_KEY", "test-key");
  const first = loadMaps();
  expect(loadMaps()).toBe(first);
  const script = document.querySelector<HTMLScriptElement>('script[src*="dapi.kakao.com"]')!;
  expect(new URL(script.src).searchParams.get("autoload")).toBe("false");
  script.dispatchEvent(new Event("error"));
  await expect(first).rejects.toThrow("로딩 실패");
  expect(script.isConnected).toBe(false);
  const maps = { load: vi.fn() };
  vi.stubGlobal("kakao", { maps });
  const retry = loadMaps();
  document.querySelector('script[src*="dapi.kakao.com"]')!.dispatchEvent(new Event("load"));
  expect(maps.load).toHaveBeenCalledOnce();
  maps.load.mock.calls[0]![0]();
  await expect(retry).resolves.toBe(maps);
});
