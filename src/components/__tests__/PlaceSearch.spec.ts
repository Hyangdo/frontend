import { beforeEach, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { searchPlaces } from "@/lib/kakaoMaps";
import PlaceSearch from "../PlaceSearch.vue";

vi.mock("@/lib/kakaoMaps", () => ({ searchPlaces: vi.fn() }));

const place = { name: "금오산", address: "경북 구미시 남통동", lat: 36.09, lng: 128.3 };

beforeEach(() => {
  vi.resetAllMocks();
});

it("검색 결과를 누르면 장소를 알리고 목록을 닫는다", async () => {
  vi.mocked(searchPlaces).mockResolvedValue([place]);
  const w = mount(PlaceSearch);
  await w.get("input").setValue(" 금오산 ");
  await w.get("input").trigger("keydown", { key: "Enter" });
  await flushPromises();

  expect(searchPlaces).toHaveBeenCalledWith("금오산");
  expect(w.text()).toContain("경북 구미시 남통동");
  await w.get("li button").trigger("click");
  expect(w.emitted("pick")).toEqual([[place]]);
  expect(w.find("li").exists()).toBe(false);
});

it("결과가 없거나 실패하면 안내한다", async () => {
  vi.mocked(searchPlaces).mockResolvedValueOnce([]);
  const w = mount(PlaceSearch);
  await w.get("input").setValue("없는곳");
  await w.get("button").trigger("click");
  await flushPromises();
  expect(w.text()).toContain("검색 결과가 없습니다");

  vi.mocked(searchPlaces).mockRejectedValueOnce(new Error("fail"));
  await w.get("button").trigger("click");
  await flushPromises();
  expect(w.get("[role=alert]").text()).toContain("지도를 눌러");
});
