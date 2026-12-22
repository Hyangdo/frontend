import { beforeEach, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { listCourses, type CourseSummary } from "@/api/courses";
import { listPlacePosts } from "@/api/placePosts";
import router from "@/router";
import RankingView from "../RankingView.vue";

vi.mock("@/api/courses", () => ({ listCourses: vi.fn() }));
vi.mock("@/api/placePosts", () => ({ listPlacePosts: vi.fn() }));

const author = { memberId: 1, nickname: "금오산지기" };
const place = { lat: 36.1, lng: 128.3, visitTime: null, stayMinutes: null, memo: null };

beforeEach(() => {
  vi.resetAllMocks();
  window.scrollTo = vi.fn();
  setActivePinia(createPinia());
});

function mountRanking() {
  return mount(RankingView, { global: { plugins: [router] } });
}

it("인기 길은 점수순 20위까지 받아 장소를 방문 순서대로 잇는다", async () => {
  vi.mocked(listCourses).mockResolvedValue({
    items: [
      {
        courseId: 7,
        title: "구미 1박 2일",
        sidoCode: "47",
        visibility: "PUBLIC",
        hashtags: [],
        items: [
          { ...place, dayNo: 2, visitOrder: 1, placeName: "중앙시장" },
          { ...place, dayNo: 1, visitOrder: 2, placeName: "금오산" },
          { ...place, dayNo: 1, visitOrder: 1, placeName: "구미역" },
        ],
        author,
        likeCount: 5,
        viewCount: 20,
        score: 70,
        createdAt: "2026-12-21T10:00:00",
        updatedAt: "2026-12-21T10:00:00",
      } satisfies CourseSummary,
    ],
    page: 1,
    size: 20,
    totalCount: 1,
  });
  await router.push("/ranking?sido=47");
  const w = mountRanking();
  await flushPromises();

  expect(listCourses).toHaveBeenCalledWith(
    { sort: "score", size: 20, sidoCode: "47" },
    expect.anything(),
  );
  expect(w.text()).toContain("구미역 → 금오산 → 중앙시장");
  expect(w.get("td a").attributes("href")).toBe("/courses/7");
  w.unmount();
});

it("인기 장소는 ‘장소명: 글 제목’과 본문 앞부분을 보여준다", async () => {
  vi.mocked(listPlacePosts).mockResolvedValue({
    items: [
      {
        postId: 12,
        sidoCode: "47",
        category: "ATTRACTION",
        title: "금오산 올레길",
        summary: "저수지를 한 바퀴 도는 평탄한 길입니다.",
        placeName: "금오산",
        lat: 36.1,
        lng: 128.3,
        author,
        viewCount: 120,
        likeCount: 12,
        score: 180,
        createdAt: "2026-12-22T09:30:00",
      },
    ],
    page: 1,
    size: 20,
    totalCount: 1,
  });
  await router.push("/ranking?tab=place");
  const w = mountRanking();
  await flushPromises();

  expect(listPlacePosts).toHaveBeenCalledWith(
    { sort: "score", size: 20, sidoCode: undefined },
    expect.anything(),
  );
  expect(w.text()).toContain("금오산: 금오산 올레길");
  expect(w.text()).toContain("저수지를 한 바퀴");
  expect(w.get("td a").attributes("href")).toBe("/place-posts/12");
  w.unmount();
});

it("권역을 고르면 그 권역의 시·도를 쉼표로 이어 보낸다", async () => {
  vi.mocked(listCourses).mockResolvedValue({ items: [], page: 1, size: 20, totalCount: 0 });
  await router.push("/ranking?region=capital");
  const w = mountRanking();
  await flushPromises();
  expect(listCourses).toHaveBeenCalledWith(
    { sort: "score", size: 20, sidoCode: "11,28,41" },
    expect.anything(),
  );
  w.unmount();
});
