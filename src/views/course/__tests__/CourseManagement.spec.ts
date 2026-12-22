import { beforeEach, it, expect, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import {
  createCourse,
  getCourse,
  deleteCourse,
  setCourseLike,
  updateCourse,
  listCourses,
  type CourseDetail,
} from "@/api/courses";
import Detail from "../CourseDetailView.vue";
import Maker from "../CourseMakerView.vue";
import List from "@/views/board/BoardView.vue";
import router from "@/router";
import { signIn } from "@/test/helpers";

vi.mock("@/api/courses", () => ({
  createCourse: vi.fn(),
  getCourse: vi.fn(),
  deleteCourse: vi.fn(),
  setCourseLike: vi.fn(),
  updateCourse: vi.fn(),
  listCourses: vi.fn(),
}));
const data: CourseDetail = {
  courseId: 7,
  title: "구미 산책",
  visibility: "PUBLIC",
  sidoCode: "47",
  hashtags: ["가족"],
  author: { memberId: 1, nickname: "여행자" },
  liked: false,
  viewCount: 10,
  score: 10,
  likeCount: 0,
  createdAt: "2026-12-21T10:00:00",
  updatedAt: "2026-12-21T10:00:00",
  items: [
    {
      dayNo: 2,
      visitOrder: 1,
      placeName: "금오산",
      lat: 36.1,
      lng: 128.3,
      visitTime: "09:30",
      memo: "메모",
      stayMinutes: 30,
    },
  ],
};
const global = { plugins: [router], stubs: { KakaoMap: true } };
beforeEach(async () => {
  vi.resetAllMocks();
  window.scrollTo = vi.fn();
  localStorage.clear();
  setActivePinia(createPinia());
  vi.mocked(getCourse).mockResolvedValue(structuredClone(data));
  await router.push("/courses/7");
});
it("비회원은 좋아요를 누르면 로그인 후 돌아올 경로를 보낸다", async () => {
  const w = mount(Detail, { global });
  await flushPromises();
  expect(w.text()).not.toContain("삭제");
  await w.get("button[aria-pressed]").trigger("click");
  await vi.waitFor(() => expect(router.currentRoute.value.query.redirect).toBe("/courses/7"));
  expect(setCourseLike).not.toHaveBeenCalled();
  w.unmount();
});
it("운영자는 공개 길 삭제만 가능하며 취소하면 요청하지 않는다", async () => {
  signIn({ memberId: 2, role: "ADMIN" });
  const w = mount(Detail, { global });
  await flushPromises();
  expect(w.text()).not.toContain("수정");
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  const button = w.findAll("button").find((b) => b.text() === "삭제")!;
  await button.trigger("click");
  expect(deleteCourse).not.toHaveBeenCalled();
  await button.trigger("click");
  await flushPromises();
  expect(deleteCourse).toHaveBeenCalledWith(7);
  await vi.waitFor(() => expect(router.currentRoute.value.name).toBe("board"));
  confirm.mockRestore();
  w.unmount();
});
it("좋아요 요청이 끝날 때까지 버튼을 잠그고 응답의 수를 표시한다", async () => {
  signIn({ memberId: 2 });
  const w = mount(Detail, { global });
  await flushPromises();
  let finish!: (v: { liked: boolean; likeCount: number }) => void;
  vi.mocked(setCourseLike).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const b = w.get("button[aria-pressed]");
  await b.trigger("click");
  await b.trigger("click");
  expect(setCourseLike).toHaveBeenCalledTimes(1);
  finish({ liked: true, likeCount: 5 });
  await flushPromises();
  expect(b.text()).toContain("좋아요 5");
  expect(b.attributes("aria-pressed")).toBe("true");
  w.unmount();
});
it("작성자 수정 화면에서 기존 일차와 상세 입력을 유지해 갱신한다", async () => {
  signIn({ memberId: 1 });
  vi.mocked(updateCourse).mockResolvedValue(data);
  const w = mount(Maker, { global, props: { editId: "7" } });
  await flushPromises();
  await w.get(".meta input").setValue("새 제목");
  await w.get("form").trigger("submit");
  await flushPromises();
  expect(updateCourse).toHaveBeenCalledWith(
    7,
    expect.objectContaining({ title: "새 제목", items: data.items, hashtags: ["가족"] }),
  );
  w.unmount();
});
it("다른 회원의 길을 따라 하면 새 길로 등록하고 원래 길은 고치지 않는다", async () => {
  signIn({ memberId: 2 });
  vi.mocked(createCourse).mockResolvedValue(8);
  const w = mount(Maker, { global, props: { copyFrom: "7" } });
  await flushPromises();
  expect(getCourse).toHaveBeenCalledWith(7, expect.anything());
  // 같은 제목의 길이 생기지 않게 제목은 비우고 원래 길을 알려 준다.
  expect((w.get(".meta input").element as HTMLInputElement).value).toBe("");
  expect(w.text()).toContain("여행자님의 ‘구미 산책’을(를) 따라 하는 중입니다.");

  await w.get(".meta input").setValue("나의 구미 산책");
  await w.get("form").trigger("submit");
  await flushPromises();
  expect(updateCourse).not.toHaveBeenCalled();
  expect(createCourse).toHaveBeenCalledWith(
    expect.objectContaining({
      title: "나의 구미 산책",
      sidoCode: "47",
      hashtags: ["가족"],
      items: data.items,
    }),
  );
  w.unmount();
});
it("다른 회원의 수정 화면은 입력을 막는다", async () => {
  signIn({ memberId: 2 });
  const w = mount(Maker, { global, props: { editId: "7" } });
  await flushPromises();
  expect(w.text()).toContain("작성자만");
  expect(w.find("form").exists()).toBe(false);
  w.unmount();
});
it("길 목록에서 시도와 검색어, 정렬 및 페이지를 전달한다", async () => {
  await router.push("/board?tab=course&sido=47&keyword=구미&sort=score&page=2");
  vi.mocked(listCourses).mockResolvedValue({ items: [data], page: 2, size: 20, totalCount: 21 });
  const w = mount(List, { global });
  await flushPromises();
  expect(listCourses).toHaveBeenCalledWith(
    { sidoCode: "47", keyword: "구미", sort: "score", page: 2 },
    expect.anything(),
  );
  expect(w.get(".entry").attributes("href")).toBe("/courses/7");
  w.unmount();
});
