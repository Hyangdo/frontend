import { it, expect, vi } from "vite-plus/test";
import { reactive, nextTick } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import KakaoMap from "../KakaoMap.vue";
import { loadMaps } from "@/lib/kakaoMaps";
vi.mock("@/lib/kakaoMaps", () => ({ loadMaps: vi.fn() }));
it("지도 클릭 좌표를 전달하고 순서 변경 및 종료 시 이전 핀을 제거한다", async () => {
  const clear = vi.fn(),
    removeListener = vi.fn();
  const line = vi.fn();
  const icons: string[] = [];
  const addListener = vi.fn();
  vi.mocked(loadMaps).mockResolvedValue({
    load: vi.fn(),
    LatLngBounds: class {
      extend = vi.fn();
    },
    LatLng: class {
      constructor(
        private y: number,
        private x: number,
      ) {}
      getLat() {
        return this.y;
      }
      getLng() {
        return this.x;
      }
    },
    Map: class {
      setBounds = vi.fn();
      getCenter = vi.fn();
      relayout = vi.fn();
      setCenter = vi.fn();
      panTo = vi.fn();
      setLevel = vi.fn();
    },
    Polyline: class {
      constructor(options: unknown) {
        line(options);
      }
      setMap = clear;
    },
    CustomOverlay: class {
      constructor(options: { content: string | HTMLElement }) {
        if (typeof options.content === "string") icons.push(options.content);
      }
      setMap = clear;
    },
    event: { addListener, removeListener },
    services: {
      Places: class {
        keywordSearch = vi.fn();
      },
    },
  });
  const center = { lat: 36, lng: 128 };
  const points = reactive([{ ...center, dayNo: 1 }]);
  const wrapper = mount(KakaoMap, { props: { center, points } });
  await flushPromises();
  addListener.mock.calls[0]![2]({ latLng: { getLat: () => 36, getLng: () => 128 } });
  expect(wrapper.emitted("select")).toEqual([[center]]);
  points.push({ lat: 37, lng: 127, dayNo: 1 });
  await nextTick();
  expect(clear).toHaveBeenCalledWith(null);
  expect(icons[icons.length - 1]).toContain(">2<");
  points.push({ ...center, dayNo: 2 });
  await nextTick();
  expect(icons[icons.length - 1]).toContain(">1<");
  expect(line).toHaveBeenCalledTimes(2);
  expect(line.mock.calls[1]![0].path).toHaveLength(2);
  wrapper.unmount();
  expect(removeListener).toHaveBeenCalledOnce();
  expect(removeListener).toHaveBeenCalledWith(...addListener.mock.calls[0]!);
});

it("지도 로딩 실패를 안내한다", async () => {
  vi.mocked(loadMaps).mockRejectedValueOnce(new Error());
  const wrapper = mount(KakaoMap, { props: { center: { lat: 36, lng: 128 }, points: [] } });
  await flushPromises();
  expect(wrapper.get("[role=status]").text()).toContain("불러오지 못했습니다");
  wrapper.unmount();
});
