import { beforeEach, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createCourse } from "@/api/courses";
import { searchPlaces } from "@/lib/kakaoMaps";
import router from "@/router";
import { signIn } from "@/test/helpers";
import Maker from "../CourseMakerView.vue";
import { readDraft, writeDraft } from "../courseDraft";

vi.mock("@/api/courses", () => ({ createCourse: vi.fn(), getCourse: vi.fn() }));
vi.mock("@/api/placePosts", () => ({ listPlacePosts: vi.fn(), getPlacePost: vi.fn() }));
vi.mock("@/lib/kakaoMaps", () => ({ searchPlaces: vi.fn(), loadMaps: vi.fn() }));

const item = {
  dayNo: 1,
  visitOrder: 1,
  placeName: "금오산",
  lat: 36.0937,
  lng: 128.3066,
  visitTime: "09:30",
  stayMinutes: 90,
  memo: "오전에",
};

beforeEach(async () => {
  vi.resetAllMocks();
  window.scrollTo = vi.fn();
  localStorage.clear();
  setActivePinia(createPinia());
  signIn();
  await router.push("/course-maker");
});

const mountMaker = () => mount(Maker, { global: { plugins: [router], stubs: { KakaoMap: true } } });

it("쓰는 동안 자동 저장하고, 검색 결과를 누르면 바로 담는다. 저장하면 지운다", async () => {
  vi.mocked(searchPlaces).mockResolvedValue([
    { name: "금오산", address: "경북 구미시", lat: 36.0937, lng: 128.3066 },
  ]);
  vi.mocked(createCourse).mockResolvedValue(3);
  const w = mountMaker();
  await flushPromises();
  expect(readDraft()).toBeNull();

  await w.get(".meta input").setValue("구미 하루");
  await w.get(".meta select").setValue("47");
  await w.get("input[aria-label='장소 검색']").setValue("금오산");
  await w.get(".place-search button").trigger("click");
  await flushPromises();
  await w.get(".place-search li button").trigger("click");
  await flushPromises();

  expect(readDraft()).toMatchObject({
    title: "구미 하루",
    sidoCode: "47",
    items: [{ dayNo: 1, visitOrder: 1, placeName: "금오산", lat: 36.0937 }],
  });

  await w.get("form").trigger("submit");
  await flushPromises();
  expect(createCourse).toHaveBeenCalled();
  expect(readDraft()).toBeNull();
  w.unmount();
});

it("작성하던 길이 있으면 알려 주고, 이어서 쓰면 내용이 돌아온다", async () => {
  writeDraft({
    title: "쓰다 만 길",
    sidoCode: "47",
    visibility: "PRIVATE",
    hashtags: ["가족"],
    items: [item],
  });
  vi.mocked(createCourse).mockResolvedValue(4);
  const w = mountMaker();
  await flushPromises();
  expect(w.get(".notice-bar").text()).toContain("쓰다 만 길");
  expect((w.get(".meta input").element as HTMLInputElement).value).toBe("");

  // 고르기 전에는 덮어쓰지 않는다.
  await w.get(".meta input").setValue("다른 제목");
  expect(readDraft()?.title).toBe("쓰다 만 길");

  await w
    .findAll(".notice-bar button")
    .find((b) => b.text() === "이어서 쓰기")!
    .trigger("click");
  await flushPromises();
  expect(w.find(".notice-bar").exists()).toBe(false);
  await w.get("form").trigger("submit");
  await flushPromises();
  expect(createCourse).toHaveBeenCalledWith({
    title: "쓰다 만 길",
    sidoCode: "47",
    visibility: "PRIVATE",
    hashtags: ["가족"],
    items: [item],
  });
  w.unmount();
});

it("지우기를 고르면 작성하던 길을 버린다", async () => {
  writeDraft({ title: "버릴 길", visibility: "PUBLIC", hashtags: [], items: [item] });
  const w = mountMaker();
  await flushPromises();
  await w
    .findAll(".notice-bar button")
    .find((b) => b.text() === "지우기")!
    .trigger("click");
  expect(readDraft()).toBeNull();
  expect(w.find(".notice-bar").exists()).toBe(false);
  w.unmount();
});
