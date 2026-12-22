import { expect, it, vi } from "vite-plus/test";
import { nextTick, reactive } from "vue";
import { flushPromises, mount } from "@vue/test-utils";
import StreetView from "../StreetView.vue";
import { loadMaps } from "@/lib/kakaoMaps";

vi.mock("@/lib/kakaoMaps", () => ({ loadMaps: vi.fn() }));

const point = { lat: 36.12, lng: 128.33 };

function fakeMaps(panoId: number | null) {
  const setPanoId = vi.fn();
  const setViewpoint = vi.fn();
  vi.mocked(loadMaps).mockResolvedValue({
    LatLng: class {
      constructor(
        public lat: number,
        public lng: number,
      ) {}
    },
    // 사진은 장소의 정남쪽 길 위에서 찍혔다.
    Roadview: class {
      setPanoId = setPanoId;
      setViewpoint = setViewpoint;
      getPosition = () => ({ getLat: () => point.lat - 0.001, getLng: () => point.lng });
    },
    event: { addListener: (_target: unknown, _name: string, listener: () => void) => listener() },
    RoadviewClient: class {
      getNearestPanoId = (
        _position: unknown,
        _radius: number,
        callback: (id: number | null) => void,
      ) => callback(panoId);
    },
  } as never);
  return { setPanoId, setViewpoint };
}

it("근처에 거리 사진이 있으면 그 자리의 사진을 장소 쪽을 바라보게 보여준다", async () => {
  const { setPanoId, setViewpoint } = fakeMaps(1234);
  const spot = reactive({ ...point });
  const wrapper = mount(StreetView, { props: { point: spot } });
  await flushPromises();

  expect(wrapper.find("h2").text()).toBe("거리 보기");
  expect(setPanoId).toHaveBeenCalledWith(1234, expect.objectContaining(point));
  // 남쪽에서 북쪽의 장소를 본다.
  expect(setViewpoint.mock.calls[0]![0].pan).toBeCloseTo(0);

  // 위치가 바뀌면 그 자리의 사진으로 바꾼다.
  Object.assign(spot, { lat: 35.19, lng: 128.08 });
  await nextTick();
  expect(setPanoId).toHaveBeenLastCalledWith(
    1234,
    expect.objectContaining({ lat: 35.19, lng: 128.08 }),
  );
});

it("근처에 거리 사진이 없거나 SDK를 못 불러오면 구역을 보여주지 않는다", async () => {
  fakeMaps(null);
  const none = mount(StreetView, { props: { point } });
  await flushPromises();
  expect(none.find("section").isVisible()).toBe(false);

  vi.mocked(loadMaps).mockRejectedValue(new Error());
  const failed = mount(StreetView, { props: { point } });
  await flushPromises();
  expect(failed.find("section").isVisible()).toBe(false);
});
