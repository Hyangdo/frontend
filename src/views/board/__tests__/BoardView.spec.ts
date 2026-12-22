import { beforeEach, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { listCourses } from "@/api/courses";
import { listFreePosts } from "@/api/freePosts";
import { listPlacePosts } from "@/api/placePosts";
import router from "@/router";
import BoardView from "../BoardView.vue";

vi.mock("@/api/courses", () => ({ listCourses: vi.fn() }));
vi.mock("@/api/placePosts", () => ({ listPlacePosts: vi.fn() }));
vi.mock("@/api/freePosts", () => ({ listFreePosts: vi.fn() }));

const author = { memberId: 1, nickname: "금오산지기" };
const empty = { items: [], page: 1, size: 20, totalCount: 0 };

beforeEach(() => {
  vi.resetAllMocks();
  window.scrollTo = vi.fn();
  setActivePinia(createPinia());
  vi.mocked(listCourses).mockResolvedValue(empty);
  vi.mocked(listPlacePosts).mockResolvedValue(empty);
  vi.mocked(listFreePosts).mockResolvedValue(empty);
});

function mountBoard() {
  return mount(BoardView, { global: { plugins: [router] } });
}

it("장소 추천 탭은 분류·시·도·검색어를 넘기고 항목을 상세로 연결한다", async () => {
  vi.mocked(listPlacePosts).mockResolvedValue({
    items: [
      {
        postId: 12,
        sidoCode: "47",
        category: "FOOD",
        title: "구미 국밥",
        summary: "",
        placeName: "역전 국밥",
        lat: 36.1,
        lng: 128.3,
        author,
        viewCount: 0,
        likeCount: 4,
        score: 0,
        createdAt: "2026-12-22T09:30:00",
      },
    ],
    page: 1,
    size: 20,
    totalCount: 1,
  });
  await router.push("/board?tab=place&category=FOOD&sido=47&keyword=국밥");
  const w = mountBoard();
  await flushPromises();

  expect(listPlacePosts).toHaveBeenCalledWith(
    { page: 1, keyword: "국밥", sidoCode: "47", category: "FOOD", sort: "latest" },
    expect.anything(),
  );
  expect(w.get(".entry").attributes("href")).toBe("/place-posts/12");
  expect(w.text()).toContain("역전 국밥");
  expect(w.find("a[href='/place-posts/new']").exists()).toBe(true);
  w.unmount();
});

it("분류는 장소 추천 탭에서만 보이고, 탭을 바꾸면 분류·검색어가 초기화된다", async () => {
  await router.push("/board?tab=place&category=FOOD&sido=47&keyword=국밥");
  const w = mountBoard();
  await flushPromises();
  expect(w.find("[aria-label='분류 선택']").exists()).toBe(true);

  const free = w.findAll(".tabs a").find((a) => a.text() === "자유 게시판")!;
  expect(free.attributes("href")).toBe("/board?tab=free&sido=47");
  await router.push(free.attributes("href")!);
  await flushPromises();

  expect(w.find("[aria-label='분류 선택']").exists()).toBe(false);
  expect(listFreePosts).toHaveBeenLastCalledWith(
    { page: 1, keyword: undefined, sidoCode: "47" },
    expect.anything(),
  );
  w.unmount();
});

it("검색하면 검색어를 주소에 넣고 첫 페이지로 돌아간다", async () => {
  await router.push("/board?tab=free&page=3");
  const w = mountBoard();
  await flushPromises();
  await w.get("input[type=search]").setValue(" 주차 ");
  await w.get("form").trigger("submit");
  await flushPromises();

  expect(router.currentRoute.value.query).toEqual({ tab: "free", keyword: "주차" });
  w.unmount();
});

it("지도 보기는 50개까지 한 번에 받아 핀으로 넘기고, 핀을 누르면 미리보기가 나온다", async () => {
  const post = {
    postId: 12,
    sidoCode: "47" as const,
    category: "FOOD" as const,
    title: "구미 국밥",
    summary: "든든합니다.",
    placeName: "역전 국밥",
    lat: 36.1,
    lng: 128.3,
    author,
    viewCount: 0,
    likeCount: 4,
    score: 0,
    createdAt: "2026-12-22T09:30:00",
  };
  vi.mocked(listPlacePosts).mockResolvedValue({ items: [post], page: 1, size: 50, totalCount: 1 });
  await router.push("/board?tab=place&view=map&page=3");
  const w = mount(BoardView, { global: { plugins: [router], stubs: { KakaoMap: true } } });
  await flushPromises();

  expect(listPlacePosts).toHaveBeenCalledWith(
    {
      page: 1,
      size: 50,
      keyword: undefined,
      sidoCode: undefined,
      category: undefined,
      sort: "latest",
    },
    expect.anything(),
  );
  const map = w.getComponent({ name: "KakaoMap" });
  expect(map.props("markers")).toEqual([
    { key: 12, lat: 36.1, lng: 128.3, label: "역전 국밥", active: false },
  ]);
  expect(w.find(".entry").exists()).toBe(false);

  map.vm.$emit("pick", 12);
  await flushPromises();
  expect(w.get(".preview").text()).toContain("구미 국밥");
  expect(w.find(".preview a[href='/place-posts/12']").exists()).toBe(true);
  expect(w.find(".preview a[href='/course-maker?placePostId=12']").exists()).toBe(true);
  w.unmount();
});
