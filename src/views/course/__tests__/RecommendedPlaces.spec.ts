import { beforeEach, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createCourse } from "@/api/courses";
import { listPlacePosts, type PlacePostSummary } from "@/api/placePosts";
import router from "@/router";
import { useAuthStore } from "@/stores/auth";
import Maker from "../CourseMakerView.vue";

vi.mock("@/api/courses", () => ({ createCourse: vi.fn(), getCourse: vi.fn() }));
vi.mock("@/api/placePosts", () => ({ listPlacePosts: vi.fn(), getPlacePost: vi.fn() }));

const post: PlacePostSummary = {
  postId: 12,
  sidoCode: "47",
  category: "FOOD",
  title: "구미역 앞 국밥",
  summary: "",
  placeName: "역전 국밥",
  lat: 36.1277,
  lng: 128.3325,
  author: { memberId: 1, nickname: "금오산지기" },
  viewCount: 0,
  likeCount: 0,
  score: 0,
  createdAt: "2026-12-22T09:30:00",
};

beforeEach(async () => {
  vi.resetAllMocks();
  window.scrollTo = vi.fn();
  setActivePinia(createPinia());
  const auth = useAuthStore();
  auth.token = "token";
  auth.member = { memberId: 1, loginId: "t", nickname: "여행자", role: "USER" };
  await router.push("/course-maker");
});

it("시·도를 고르면 추천 장소가 나오고, 담으면 선택한 일차에 들어가 그대로 저장된다", async () => {
  vi.mocked(listPlacePosts).mockResolvedValue({ items: [post], page: 1, size: 10, totalCount: 1 });
  vi.mocked(createCourse).mockResolvedValue(3);
  const w = mount(Maker, {
    global: { plugins: [router], stubs: { KakaoMap: true, PlaceSearch: true } },
  });
  await flushPromises();
  expect(w.find(".recommended").exists()).toBe(false);

  await w.get(".meta select").setValue("47");
  await flushPromises();
  expect(listPlacePosts).toHaveBeenCalledWith(
    { sidoCode: "47", sort: "score", size: 10 },
    expect.anything(),
  );
  const add = w.get(".recommended li button");
  expect(add.text()).toBe("1일차에 담기");
  await add.trigger("click");
  expect(w.get(".recommended li button").text()).toBe("담김");

  await w.get(".meta input").setValue("구미 먹거리 길");
  await w.get("form").trigger("submit");
  await flushPromises();
  expect(vi.mocked(createCourse).mock.calls[0]?.[0].items).toEqual([
    expect.objectContaining({ dayNo: 1, visitOrder: 1, placeName: "역전 국밥", lat: 36.1277 }),
  ]);
  w.unmount();
});
