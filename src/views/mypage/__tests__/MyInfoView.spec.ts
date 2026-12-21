import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { AxiosError, AxiosHeaders } from "axios";
import { createPinia, setActivePinia } from "pinia";
import * as membersApi from "@/api/members";
import type { MemberDetail } from "@/api/types";
import router from "@/router";
import { useAuthStore } from "@/stores/auth";
import MyInfoView from "../MyInfoView.vue";

vi.mock("@/api/members", () => ({ getMe: vi.fn(), updateMe: vi.fn(), withdraw: vi.fn() }));

window.scrollTo = vi.fn();

const me: MemberDetail = {
  memberId: 3,
  loginId: "gumi01",
  nickname: "금오산지기",
  regionCode: null,
  role: "USER",
  sidoName: null,
  sigunguName: null,
  createdAt: "2026-12-21T10:00:00",
};

function passwordMismatch() {
  const headers = new AxiosHeaders();
  return new AxiosError("error", "400", { headers }, null, {
    status: 400,
    statusText: "",
    headers,
    config: { headers },
    data: { code: "PASSWORD_MISMATCH", message: "서버 메시지" },
  });
}

async function mountView() {
  const wrapper = mount(MyInfoView, { global: { plugins: [router] } });
  await flushPromises();
  return wrapper;
}

describe("내 정보 화면", () => {
  beforeEach(async () => {
    localStorage.clear();
    setActivePinia(createPinia());
    vi.clearAllMocks();
    const auth = useAuthStore();
    auth.token = "token";
    auth.member = { ...me };
    vi.mocked(membersApi.getMe).mockResolvedValue(me);
    await router.push("/my/info");
  });

  it("닉네임을 바꾸면 바뀐 항목만 보내고 저장된 회원 정보도 바뀐다", async () => {
    vi.mocked(membersApi.updateMe).mockResolvedValue({ ...me, nickname: "새 닉네임" });
    const wrapper = await mountView();
    await wrapper.find("input[name=nickname]").setValue("새 닉네임");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(membersApi.updateMe).toHaveBeenCalledWith({ nickname: "새 닉네임" });
    expect(useAuthStore().member?.nickname).toBe("새 닉네임");
    expect(localStorage.getItem("hyangdo.member")).toContain("새 닉네임");
  });

  it("현재 비밀번호가 틀리면 오류를 보여준다", async () => {
    vi.mocked(membersApi.updateMe).mockRejectedValue(passwordMismatch());
    const wrapper = await mountView();
    await wrapper.find("input[name=currentPassword]").setValue("wrong");
    await wrapper.find("input[name=newPassword]").setValue("new-pw");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(membersApi.updateMe).toHaveBeenCalledWith({
      currentPassword: "wrong",
      newPassword: "new-pw",
    });
    expect(wrapper.find("[role=alert]").text()).toContain("현재 비밀번호가 맞지 않습니다");
  });

  it("조회에 실패하면 다시 시도할 수 있다", async () => {
    vi.mocked(membersApi.getMe).mockRejectedValueOnce(new Error("network"));
    const wrapper = await mountView();
    expect(wrapper.text()).toContain("불러오지 못했습니다");

    await wrapper.find("button").trigger("click");
    await flushPromises();
    expect(wrapper.find("input[name=nickname]").exists()).toBe(true);
  });

  it("탈퇴하면 로그아웃 상태로 홈에 간다", async () => {
    vi.mocked(membersApi.withdraw).mockResolvedValue();
    const wrapper = await mountView();
    await wrapper.find(".withdraw button").trigger("click");
    await wrapper.find("input[name=withdrawPassword]").setValue("pw");
    await wrapper.find(".withdraw form").trigger("submit");
    await flushPromises();

    expect(membersApi.withdraw).toHaveBeenCalledWith("pw");
    expect(useAuthStore().isLoggedIn).toBe(false);
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe("home"));
  });
});
