import { it, expect, vi } from "vite-plus/test";
import { reactive, nextTick } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import NaverMap from "../NaverMap.vue";
import { loadMaps } from "@/lib/naverMaps";
vi.mock("@/lib/naverMaps", () => ({ loadMaps: vi.fn() }));
it("지도 클릭 좌표를 전달하고 순서 변경 및 종료 시 이전 핀을 제거한다", async () => {
  const clear = vi.fn(),
    destroy = vi.fn(),
    removeListener = vi.fn();
  const icons: string[] = [];
  const addListener = vi.fn();
  vi.mocked(loadMaps).mockResolvedValue({
    LatLng: class {
      constructor(
        private y: number,
        private x: number,
      ) {}
      lat() {
        return this.y;
      }
      lng() {
        return this.x;
      }
    },
    Map: class {
      setCenter = vi.fn();
      destroy = destroy;
    },
    Marker: class {
      constructor(options: { icon: { content: string } }) {
        icons.push(options.icon.content);
      }
      setMap = clear;
    },
    Event: { addListener, removeListener },
  });
  const center = { lat: 36, lng: 128 };
  const points = reactive([center]);
  const wrapper = mount(NaverMap, { props: { center, points } });
  await flushPromises();
  addListener.mock.calls[0]![2]({ coord: { lat: () => 36, lng: () => 128 } });
  expect(wrapper.emitted("select")).toEqual([[center]]);
  points.push({ lat: 37, lng: 127 });
  await nextTick();
  expect(clear).toHaveBeenCalledWith(null);
  expect(icons[icons.length - 1]).toContain(">2<");
  wrapper.unmount();
  expect(removeListener).toHaveBeenCalledOnce();
  expect(destroy).toHaveBeenCalledOnce();
});
