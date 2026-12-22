import { beforeEach, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { listCourses, type CourseSummary } from "@/api/courses";
import { listFreePosts } from "@/api/freePosts";
import { listPlacePosts } from "@/api/placePosts";
import router from "@/router";
import HomeView from "../HomeView.vue";

vi.mock("@/api/courses", () => ({ listCourses: vi.fn() }));
vi.mock("@/api/placePosts", () => ({ listPlacePosts: vi.fn() }));
vi.mock("@/api/freePosts", () => ({ listFreePosts: vi.fn() }));

const author = { memberId: 1, nickname: "금오산지기" };
const empty = { items: [], page: 1, size: 3, totalCount: 0 };
const place = { lat: 36.1, lng: 128.3, visitTime: null, stayMinutes: null, memo: null };

function course(courseId: number, title: string): CourseSummary {
  return {
    courseId,
    title,
    sidoCode: "47",
    visibility: "PUBLIC",
    hashtags: [],
    items: [
      { ...place, dayNo: 2, visitOrder: 1, placeName: "중앙시장" },
      { ...place, dayNo: 1, visitOrder: 2, placeName: "금오산" },
      { ...place, dayNo: 1, visitOrder: 1, placeName: "구미역" },
    ],
    author,
    likeCount: 0,
    viewCount: 0,
    score: 0,
    createdAt: "2026-12-21T10:00:00",
    updatedAt: "2026-12-21T10:00:00",
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  window.scrollTo = vi.fn();
  setActivePinia(createPinia());
  vi.mocked(listCourses).mockResolvedValue(empty);
  vi.mocked(listPlacePosts).mockResolvedValue(empty);
  vi.mocked(listFreePosts).mockResolvedValue(empty);
});

function mountHome() {
  return mount(HomeView, { global: { plugins: [router], stubs: { BaseMap: true } } });
}

it("인기 길 1~3위를 번호 버튼으로 넘기고 일차별 장소 순서를 보여준다", async () => {
  vi.mocked(listCourses).mockResolvedValue({
    items: [course(7, "구미 1박 2일"), course(8, "경주 당일치기")],
    page: 1,
    size: 3,
    totalCount: 2,
  });
  await router.push("/");
  const w = mountHome();
  await flushPromises();

  expect(listCourses).toHaveBeenCalledWith({ sort: "score", size: 3 });
  // 일차 순서, 그 안에서는 방문 순서대로
  const days = w.findAll(".days > li").map((day) => ({
    day: day.find(".day").text(),
    stops: day.findAll(".stops li").map((stop) => stop.text()),
  }));
  expect(days).toEqual([
    { day: "1일차", stops: ["구미역", "금오산"] },
    { day: "2일차", stops: ["중앙시장"] },
  ]);
  expect(w.find("a[href='/courses/7']").exists()).toBe(true);

  await w.findAll(".pager button")[1]!.trigger("click");
  expect(w.text()).toContain("경주 당일치기");
  expect(w.find("a[href='/courses/8']").exists()).toBe(true);

  // 이전·다음 길 버튼. 끝에서는 반대쪽 끝으로 돈다(길이 둘이라 다음도 이전도 첫 길)
  await w.find("button[aria-label='다음 길']").trigger("click");
  expect(w.find("a[href='/courses/7']").exists()).toBe(true);
  await w.find("button[aria-label='이전 길']").trigger("click");
  expect(w.find("a[href='/courses/8']").exists()).toBe(true);
  w.unmount();
});

it("길도 장소도 없으면 안내 문구를 보여준다", async () => {
  await router.push("/");
  const w = mountHome();
  await flushPromises();

  expect(w.text()).toContain("첫 길을 만들어 보세요");
  expect(w.text()).toContain("아직 추천 글이 없습니다");
  w.unmount();
});

it("시·도 탭을 바꾸면 그 시·도의 인기 장소를 다시 불러온다", async () => {
  await router.push("/");
  const w = mountHome();
  await flushPromises();
  expect(listPlacePosts).toHaveBeenLastCalledWith(
    { sort: "score", size: 3, sidoCode: undefined },
    expect.anything(),
  );

  await router.push("/?sido=47");
  await flushPromises();
  expect(listPlacePosts).toHaveBeenLastCalledWith(
    { sort: "score", size: 3, sidoCode: "47" },
    expect.anything(),
  );
  expect(listFreePosts).toHaveBeenCalledWith({ size: 8 });
  w.unmount();
});
