import { beforeEach, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createComment, deleteComment, listComments, type Comment } from "@/api/comments";
import router from "@/router";
import { apiError, signIn } from "@/test/helpers";
import CommentSection from "../CommentSection.vue";

vi.mock("@/api/comments", () => ({
  listComments: vi.fn(),
  createComment: vi.fn(),
  deleteComment: vi.fn(),
}));

const mine: Comment = {
  commentId: 2,
  content: "걷기 편했어요.",
  author: { memberId: 1, nickname: "여행자" },
  createdAt: "2026-12-22T10:00:00",
};
const others: Comment = {
  commentId: 1,
  content: "주차가 어려웠어요.",
  author: { memberId: 2, nickname: "부산갈매기" },
  createdAt: "2026-12-21T10:00:00",
};
const pageOf = (items: Comment[], totalCount = items.length) => ({
  items,
  page: 1,
  size: 20,
  totalCount,
});

beforeEach(async () => {
  vi.resetAllMocks();
  window.scrollTo = vi.fn();
  setActivePinia(createPinia());
  await router.push("/courses/7");
});

function mountSection() {
  return mount(CommentSection, {
    props: { target: "courses", id: 7 },
    global: { plugins: [router] },
  });
}

it("방문자는 후기를 읽고, 쓰려면 로그인하라는 안내를 본다", async () => {
  vi.mocked(listComments).mockResolvedValue(pageOf([mine, others]));
  const w = mountSection();
  await flushPromises();

  expect(listComments).toHaveBeenCalledWith("courses", 7, { page: 1 }, expect.anything());
  expect(w.get("h2").text()).toContain("2");
  expect(w.text()).toContain("주차가 어려웠어요.");
  expect(w.find("textarea").exists()).toBe(false);
  expect(w.get("a").attributes("href")).toBe("/login?redirect=/courses/7");
  expect(w.find(".delete").exists()).toBe(false);
});

it("회원이 후기를 남기면 목록을 다시 받아 맨 위에 보여준다", async () => {
  signIn();
  vi.mocked(listComments).mockResolvedValueOnce(pageOf([others]));
  const w = mountSection();
  await flushPromises();

  vi.mocked(createComment).mockResolvedValue(2);
  vi.mocked(listComments).mockResolvedValueOnce(pageOf([mine, others]));
  await w.get("textarea").setValue(" 걷기 편했어요. ");
  await w.get("form").trigger("submit");
  await flushPromises();

  expect(createComment).toHaveBeenCalledWith("courses", 7, "걷기 편했어요.");
  expect(w.findAll("li")[0]!.text()).toContain("걷기 편했어요.");
  expect((w.get("textarea").element as HTMLTextAreaElement).value).toBe("");
  expect(w.get("h2").text()).toContain("2");
});

it("자신의 후기만 지울 수 있고, 운영자는 모두 지운다", async () => {
  signIn();
  vi.mocked(listComments).mockResolvedValue(pageOf([mine, others]));
  vi.mocked(deleteComment).mockResolvedValue();
  vi.spyOn(window, "confirm").mockReturnValue(true);
  const w = mountSection();
  await flushPromises();
  expect(w.findAll(".delete")).toHaveLength(1);

  await w.get(".delete").trigger("click");
  await flushPromises();
  expect(deleteComment).toHaveBeenCalledWith(2);
  expect(w.findAll("li")).toHaveLength(1);
  expect(w.get("h2").text()).toContain("1");

  signIn({ memberId: 9, role: "ADMIN" });
  const admin = mountSection();
  await flushPromises();
  expect(admin.findAll(".delete")).toHaveLength(2);
});

it("더 보기로 다음 쪽을 이어 붙이고, 작성 오류를 보여준다", async () => {
  signIn();
  vi.mocked(listComments).mockResolvedValueOnce(pageOf([mine], 2));
  const w = mountSection();
  await flushPromises();

  vi.mocked(listComments).mockResolvedValueOnce({ ...pageOf([others], 2), page: 2 });
  await w
    .findAll("button")
    .find((b) => b.text() === "후기 더 보기")!
    .trigger("click");
  await flushPromises();
  expect(listComments).toHaveBeenLastCalledWith("courses", 7, { page: 2 }, undefined);
  expect(w.findAll("li")).toHaveLength(2);
  expect(w.text()).not.toContain("후기 더 보기");

  vi.mocked(createComment).mockRejectedValue(
    apiError(404, "NOT_FOUND", "요청한 대상을 찾을 수 없습니다."),
  );
  await w.get("textarea").setValue("후기");
  await w.get("form").trigger("submit");
  await flushPromises();
  expect(w.get("[role=alert]").text()).toBe("요청한 대상을 찾을 수 없습니다.");
});
