import { expect, it, vi } from "vite-plus/test";
import { nextTick, reactive } from "vue";
import { flushPromises, mount } from "@vue/test-utils";
import BaseMap from "../BaseMap.vue";
import { loadMapLibre } from "@/lib/maplibre";

vi.mock("@/lib/maplibre", () => ({ loadMapLibre: vi.fn() }));
vi.mock("@/lib/mapStyle", () => ({ loadMapStyle: vi.fn().mockResolvedValue({}) }));
vi.mock("@/lib/roadRoute", () => ({ roadPath: vi.fn().mockRejectedValue(new Error()) }));

it("지도를 누른 좌표와 누른 이름 핀을 알리고, 길이 바뀌면 핀을 다시 그리며, 끝날 때 핀과 이벤트를 치우고 지도는 남긴다", async () => {
  const handlers: Record<string, (event?: unknown) => void> = {};
  const remove = vi.fn();
  const off = vi.fn();
  const pins: { element: HTMLElement; remove: ReturnType<typeof vi.fn> }[] = [];
  const handler = () => ({ enable: vi.fn(), disable: vi.fn() });
  class FakeMap {
    on = (name: string, fn: (event?: unknown) => void) => (handlers[name] = fn);
    once = (name: string, fn: (event?: unknown) => void) => (handlers[name] = fn);
    off = off;
    remove = remove;
    resize = vi.fn();
    jumpTo = vi.fn();
    stop = vi.fn();
    triggerRepaint = vi.fn();
    getStyle = () => ({ sources: {} });
    isSourceLoaded = () => true;
    cameraForBounds = vi.fn();
    addControl = vi.fn();
    removeControl = vi.fn();
    addSource = vi.fn();
    addLayer = vi.fn();
    getSource = () => ({ setData: vi.fn() });
    fitBounds = vi.fn();
    flyTo = vi.fn();
    dragPan = handler();
    dragRotate = handler();
    scrollZoom = handler();
    boxZoom = handler();
    doubleClickZoom = handler();
    keyboard = handler();
    touchZoomRotate = handler();
    touchPitch = handler();
  }
  class FakePin {
    remove = vi.fn();
    constructor(options: { element: HTMLElement }) {
      pins.push({ element: options.element, remove: this.remove });
    }
    setLngLat = () => this;
    addTo = () => this;
  }
  vi.mocked(loadMapLibre).mockResolvedValue({
    Map: FakeMap,
    Marker: FakePin,
    NavigationControl: class {},
    LngLatBounds: class {
      extend = vi.fn();
    },
  } as never);

  const center = { lat: 36, lng: 128 };
  const points = reactive([{ ...center, dayNo: 1, visitOrder: 1 }]);
  const wrapper = mount(BaseMap, {
    props: {
      center,
      points,
      markers: [{ ...center, key: 7, label: "금오산" }],
    },
  });
  await flushPromises();
  // 지도는 스타일만 준비되면(style.load) 핀과 경로를 얹기 시작한다.
  handlers["style.load"]!();
  await flushPromises();

  handlers.click!({ lngLat: { lat: 36.1, lng: 128.3 } });
  expect(wrapper.emitted("select")).toEqual([[{ lat: 36.1, lng: 128.3 }]]);

  // 이름 핀을 누르면 key를 알리고, 지도 누르기로 번지지 않는다.
  const marker = pins.find((pin) => pin.element.textContent === "금오산")!;
  const click = new MouseEvent("click", { bubbles: true });
  const stop = vi.spyOn(click, "stopPropagation");
  marker.element.dispatchEvent(click);
  expect(wrapper.emitted("pick")).toEqual([[7]]);
  expect(stop).toHaveBeenCalled();

  const first = pins.find((pin) => pin.element.textContent === "1")!;
  points.splice(
    0,
    1,
    { lat: 36.2, lng: 128.4, dayNo: 1, visitOrder: 1 },
    { ...center, dayNo: 1, visitOrder: 2 },
  );
  await nextTick();
  expect(first.remove).toHaveBeenCalled();
  expect(pins.filter((pin) => pin.element.textContent === "2")).toHaveLength(1);

  // 끝나면 핀과 지도 누르기 이벤트를 치우고, 지도 자체는 다음 화면이 빌려 쓰도록 남긴다.
  wrapper.unmount();
  expect(pins.every((pin) => pin.remove.mock.calls.length > 0)).toBe(true);
  expect(off).toHaveBeenCalledWith("click", expect.any(Function));
  expect(remove).not.toHaveBeenCalled();
});
