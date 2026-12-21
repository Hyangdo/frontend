import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { AxiosError, AxiosHeaders } from "axios";
import { createPinia, setActivePinia } from "pinia";
import { deleteNotice, getNotice, listNotices, updateNotice } from "@/api/notices";
import router from "@/router";
import { useAuthStore } from "@/stores/auth";
import Detail from "../NoticeDetailView.vue";
import Form from "../NoticeFormView.vue";
import List from "../NoticeListView.vue";

vi.mock("@/api/notices", () => ({
  listNotices: vi.fn(),
  createNotice: vi.fn(),
  getNotice: vi.fn(),
  updateNotice: vi.fn(),
  deleteNotice: vi.fn(),
}));

const notice = {
  noticeId: 3,
  title: "서비스 점검 안내",
  content: "12월 24일 새벽에 점검합니다.",
  createdAt: "2026-12-22T09:30:00",
  updatedAt: "2026-12-22T09:30:00",
};

const global = { plugins: [router] };

function signIn(role: "USER" | "ADMIN") {
  const auth = useAuthStore();
  auth.token = "token";
  auth.member = { memberId: 1, loginId: "tester", nickname: "여행자", regionCode: null, role };
}

beforeEach(() => {
  vi.resetAllMocks();
  window.scrollTo = vi.fn();
  localStorage.clear();
  setActivePinia(createPinia());
  vi.mocked(getNotice).mockResolvedValue({ ...notice });
});

describe("공지", () => {
  it("목록은 누구나 보고, 작성 버튼은 운영자에게만 보인다", async () => {
    vi.mocked(listNotices).mockResolvedValue({ items: [notice], page: 1, size: 20, totalCount: 1 });
    await router.push("/notices");
    const visitor = mount(List, { global });
    await flushPromises();
    expect(visitor.text()).toContain("서비스 점검 안내");
    expect(visitor.text()).not.toContain("공지 쓰기");

    signIn("ADMIN");
    const admin = mount(List, { global });
    await flushPromises();
    expect(admin.text()).toContain("공지 쓰기");
  });

  it("상세의 수정·삭제는 운영자에게만 보이고, 삭제하면 목록으로 간다", async () => {
    await router.push("/notices/3");
    signIn("USER");
    const user = mount(Detail, { global });
    await flushPromises();
    expect(user.text()).not.toContain("삭제");

    signIn("ADMIN");
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const admin = mount(Detail, { global });
    await flushPromises();
    await admin
      .findAll("button")
      .find((b) => b.text() === "삭제")!
      .trigger("click");
    await flushPromises();
    expect(deleteNotice).toHaveBeenCalledWith(3);
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe("notice-list"));
  });

  it("없는 공지면 찾을 수 없다고 안내한다", async () => {
    const headers = new AxiosHeaders();
    vi.mocked(getNotice).mockRejectedValue(
      new AxiosError("error", "404", { headers }, null, {
        status: 404,
        statusText: "",
        headers,
        config: { headers },
        data: { code: "NOT_FOUND", message: "없음" },
      }),
    );
    await router.push("/notices/99");
    const w = mount(Detail, { global });
    await flushPromises();
    expect(w.text()).toContain("찾을 수 없는 공지");
  });

  it("수정 화면은 기존 값을 채우고, 저장하면 상세로 간다", async () => {
    signIn("ADMIN");
    vi.mocked(updateNotice).mockResolvedValue({ ...notice, title: "점검 일정 변경" });
    await router.push("/notices/3/edit");
    const w = mount(Form, { global });
    await flushPromises();
    expect((w.find("textarea[name=content]").element as HTMLTextAreaElement).value).toBe(
      notice.content,
    );

    await w.find("input[name=title]").setValue("점검 일정 변경");
    await w.find("form").trigger("submit");
    await flushPromises();
    expect(updateNotice).toHaveBeenCalledWith(3, {
      title: "점검 일정 변경",
      content: notice.content,
    });
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe("/notices/3"));
  });
});
