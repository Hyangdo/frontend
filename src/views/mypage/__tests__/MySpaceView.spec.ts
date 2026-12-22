import { beforeEach, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { listCourses } from "@/api/courses";
import { listFreePosts } from "@/api/freePosts";
import { listPlacePosts } from "@/api/placePosts";
import router from "@/router";
import { signIn } from "@/test/helpers";
import MySpaceView from "../MySpaceView.vue";

vi.mock("@/api/courses", () => ({ listCourses: vi.fn() }));
vi.mock("@/api/placePosts", () => ({ listPlacePosts: vi.fn() }));
vi.mock("@/api/freePosts", () => ({ listFreePosts: vi.fn() }));

const author = { memberId: 1, nickname: "금오산지기" };
const empty = { items: [], page: 1, size: 20, totalCount: 0 };

beforeEach(() => {
  vi.resetAllMocks();
  window.scrollTo = vi.fn();
  setActivePinia(createPinia());
  signIn({ loginId: "gumi01", nickname: "금오산지기" });
  vi.mocked(listCourses).mockResolvedValue(empty);
  vi.mocked(listPlacePosts).mockResolvedValue(empty);
  vi.mocked(listFreePosts).mockResolvedValue(empty);
});

function mountView() {
  return mount(MySpaceView, { global: { plugins: [router] } });
}

it("기본 탭은 내가 작성한 길이고 나만 보기 길도 공개 범위와 함께 보여준다", async () => {
  vi.mocked(listCourses).mockResolvedValue({
    items: [
      {
        courseId: 7,
        title: "가족 여행",
        sidoCode: "47",
        visibility: "PRIVATE",
        hashtags: [],
        items: [],
        author,
        likeCount: 0,
        viewCount: 0,
        score: 0,
        createdAt: "2026-12-22T09:30:00",
        updatedAt: "2026-12-22T09:30:00",
      },
    ],
    page: 1,
    size: 20,
    totalCount: 1,
  });
  await router.push("/my");
  const w = mountView();
  await flushPromises();

  expect(listCourses).toHaveBeenCalledWith({ page: 1, mine: true }, expect.anything());
  expect(w.get(".entry").attributes("href")).toBe("/courses/7");
  expect(w.get(".entry").text()).toContain("나만 보기");
  expect(w.find("a[href='/my/info']").exists()).toBe(true);
  w.unmount();
});

it("탭과 페이지를 주소에서 읽어 해당 목록을 불러온다", async () => {
  await router.push("/my?tab=free&page=2");
  const w = mountView();
  await flushPromises();
  expect(listFreePosts).toHaveBeenCalledWith({ page: 2, mine: true }, expect.anything());
  expect(w.text()).toContain("아직 작성한 글이 없습니다.");

  const place = w.findAll(".tabs a").find((a) => a.text() === "내가 작성한 장소")!;
  expect(place.attributes("href")).toBe("/my?tab=place");
  await router.push(place.attributes("href")!);
  await flushPromises();
  expect(listPlacePosts).toHaveBeenLastCalledWith({ page: 1, mine: true }, expect.anything());
  w.unmount();
});

it("불러오기에 실패하면 다시 시도할 수 있다", async () => {
  vi.mocked(listFreePosts).mockRejectedValueOnce(new Error("network"));
  await router.push("/my?tab=free");
  const w = mountView();
  await flushPromises();
  expect(w.get("[role=alert]").text()).toBe("목록을 불러오지 못했습니다.");

  await w.get("button").trigger("click");
  await flushPromises();
  expect(listFreePosts).toHaveBeenCalledTimes(2);
  expect(w.find("[role=alert]").exists()).toBe(false);
  w.unmount();
});

it("좋아요한 길 탭은 좋아요한 글을 받아 작성자와 함께 보여준다", async () => {
  vi.mocked(listCourses).mockResolvedValue({
    items: [
      {
        courseId: 9,
        title: "부산 바다 이틀",
        sidoCode: "26",
        visibility: "PUBLIC",
        hashtags: [],
        items: [],
        author: { memberId: 2, nickname: "부산갈매기" },
        likeCount: 4,
        viewCount: 0,
        score: 0,
        createdAt: "2026-12-07T10:00:00",
        updatedAt: "2026-12-07T10:00:00",
      },
    ],
    page: 1,
    size: 20,
    totalCount: 1,
  });
  await router.push("/my?tab=liked-course");
  const w = mountView();
  await flushPromises();

  expect(listCourses).toHaveBeenCalledWith({ page: 1, liked: true }, expect.anything());
  expect(w.get(".entry").text()).toContain("부산갈매기");
  expect(w.get(".entry").text()).not.toContain("전체 공개");

  await router.push("/my?tab=liked-place");
  await flushPromises();
  expect(listPlacePosts).toHaveBeenCalledWith({ page: 1, liked: true }, expect.anything());
  expect(w.text()).toContain("아직 좋아요한 글이 없습니다.");
  w.unmount();
});
