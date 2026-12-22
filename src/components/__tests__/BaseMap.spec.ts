import { expect, it, vi } from "vite-plus/test";
import { nextTick, reactive } from "vue";
import { flushPromises, mount } from "@vue/test-utils";
import BaseMap from "../BaseMap.vue";
import { loadMapLibre } from "@/lib/maplibre";

vi.mock("@/lib/maplibre", () => ({ loadMapLibre: vi.fn() }));
vi.mock("@/lib/mapStyle", () => ({ loadMapStyle: vi.fn().mockResolvedValue({}) }));
vi.mock("@/lib/roadRoute", () => ({ roadPath: vi.fn().mockRejectedValue(new Error()) }));

it("지도를 누른 좌표와 누른 이름 핀을 알리고, 길이 바뀌면 핀을 다시 그린다. 끝나면 지도를 지우지 않고 다음 화면이 다시 쓴다", async () => {
  const handlers: Record<string, (event?: unknown) => void> = {};
  const remove = vi.fn();
  const created = vi.fn();
  const gesture = { enable: vi.fn(), disable: vi.fn() };
  const pins: { element: HTMLElement; remove: ReturnType<typeof vi.fn> }[] = [];
  class FakeMap {
    constructor() {
      created();
    }
    on = (name: string, handler: (event?: unknown) => void) => (handlers[name] = handler);
    once = (name: string, handler: (event?: unknown) => void) => (handlers[name] = handler);
    off = (name: string) => delete handlers[name];
    remove = remove;
    removeControl = vi.fn();
    resize = vi.fn();
    stop = vi.fn();
    jumpTo = vi.fn();
    triggerRepaint = vi.fn();
    scrollZoom = gesture;
    boxZoom = gesture;
    dragRotate = gesture;
    dragPan = gesture;
    keyboard = gesture;
    doubleClickZoom = gesture;
    touchZoomRotate = gesture;
    touchPitch = gesture;
    addControl = vi.fn();
    addSource = vi.fn();
    addLayer = vi.fn();
    getSource = () => ({ setData: vi.fn() });
    fitBounds = vi.fn();
    flyTo = vi.fn();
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
  handlers.load!();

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

  // 화면을 떠나면 이 화면의 핀과 누르기 처리만 걷어 내고 지도는 남긴다.
  wrapper.unmount();
  expect(remove).not.toHaveBeenCalled();
  expect(marker.remove).toHaveBeenCalled();
  expect(handlers.click).toBeUndefined();

  // 다음 화면은 지도를 새로 만들지 않고, 미리 보기면 조작을 끈다.
  const next = mount(BaseMap, { props: { center, points: [], preview: true } });
  await flushPromises();
  expect(created).toHaveBeenCalledOnce();
  expect(gesture.disable).toHaveBeenCalled();
  expect(next.element.querySelector("div div")).not.toBeNull();
});
