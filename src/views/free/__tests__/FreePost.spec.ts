import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createFreePost, deleteFreePost, getFreePost, type FreePostDetail } from "@/api/freePosts";
import router from "@/router";
import { signIn } from "@/test/helpers";
import Detail from "../FreePostDetailView.vue";
import Form from "../FreePostFormView.vue";

vi.mock("@/api/comments", () => ({
  listComments: vi.fn().mockResolvedValue({ items: [], page: 1, size: 20, totalCount: 0 }),
  createComment: vi.fn(),
  deleteComment: vi.fn(),
}));
vi.mock("@/api/freePosts", () => ({
  createFreePost: vi.fn(),
  getFreePost: vi.fn(),
  updateFreePost: vi.fn(),
  deleteFreePost: vi.fn(),
}));

const post: FreePostDetail = {
  freePostId: 5,
  sidoCode: "47",
  title: "주말에 금오산 주차 어떤가요",
  content: "자리가 있을까요?",
  author: { memberId: 1, nickname: "금오산지기" },
  createdAt: "2026-12-22T09:30:00",
  updatedAt: "2026-12-22T09:30:00",
};

const global = { plugins: [router] };

beforeEach(() => {
  vi.resetAllMocks();
  window.scrollTo = vi.fn();
  localStorage.clear();
  setActivePinia(createPinia());
  vi.mocked(getFreePost).mockResolvedValue(structuredClone(post));
});

describe("자유게시판 글 상세", () => {
  it("작성자가 아닌 회원에게는 수정·삭제가 보이지 않는다", async () => {
    signIn({ memberId: 2 });
    await router.push("/free-posts/5");
    const w = mount(Detail, { global });
    await flushPromises();

    expect(w.text()).toContain("주말에 금오산 주차 어떤가요");
    expect(w.text()).not.toContain("수정");
    expect(w.text()).not.toContain("삭제");
  });

  it("운영자는 삭제만 할 수 있고, 삭제하면 게시판 자유 탭으로 간다", async () => {
    signIn({ memberId: 2, role: "ADMIN" });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    await router.push("/free-posts/5");
    const w = mount(Detail, { global });
    await flushPromises();
    expect(w.text()).not.toContain("수정");

    await w
      .findAll("button")
      .find((b) => b.text() === "삭제")!
      .trigger("click");
    await flushPromises();
    expect(deleteFreePost).toHaveBeenCalledWith(5);
    await vi.waitFor(() => expect(router.currentRoute.value.query.tab).toBe("free"));
  });
});

describe("자유게시판 글 작성·수정", () => {
  it("모두 채워야 등록할 수 있고, 등록하면 상세로 간다", async () => {
    signIn({ memberId: 1 });
    vi.mocked(createFreePost).mockResolvedValue(5);
    await router.push("/free-posts/new");
    const w = mount(Form, { global });
    await w.find("input[name=title]").setValue("제목");
    await w.find("textarea[name=content]").setValue("본문");
    const submit = () => w.find("button[type=submit]").element as HTMLButtonElement;
    expect(submit().disabled).toBe(true);

    await w.find("select[name=sidoCode]").setValue("47");
    expect(submit().disabled).toBe(false);
    await w.find("form").trigger("submit");
    await flushPromises();

    expect(createFreePost).toHaveBeenCalledWith({ sidoCode: "47", title: "제목", content: "본문" });
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe("/free-posts/5"));
  });

  it("작성자가 아니면 수정 화면에서 상세로 돌려보낸다", async () => {
    signIn({ memberId: 2 });
    await router.push("/free-posts/5/edit");
    mount(Form, { global });
    await flushPromises();

    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe("free-post-detail"));
  });
});
