import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { AxiosError, AxiosHeaders } from "axios";
import { createPinia, setActivePinia } from "pinia";
import * as authApi from "@/api/auth";
import * as membersApi from "@/api/members";
import router from "@/router";
import LoginView from "../LoginView.vue";
import SignupView from "../SignupView.vue";

vi.mock("@/api/auth", () => ({ login: vi.fn(), logout: vi.fn() }));
vi.mock("@/api/members", () => ({ checkLoginId: vi.fn(), signup: vi.fn() }));

window.scrollTo = vi.fn();

function apiError(status: number, code: string) {
  const headers = new AxiosHeaders();
  return new AxiosError("error", String(status), { headers }, null, {
    status,
    statusText: "",
    headers,
    config: { headers },
    data: { code, message: "서버 메시지" },
  });
}

function mountView(component: typeof LoginView) {
  return mount(component, { global: { plugins: [router] } });
}

describe("로그인 화면", () => {
  beforeEach(async () => {
    localStorage.clear();
    setActivePinia(createPinia());
    vi.clearAllMocks();
    await router.push("/");
  });

  it("로그인하면 redirect 경로로 돌아간다", async () => {
    vi.mocked(authApi.login).mockResolvedValue({
      accessToken: "token",
      member: {
        memberId: 1,
        loginId: "gumi01",
        nickname: "금오산지기",
        regionCode: null,
        role: "USER",
      },
    });
    await router.push("/login?redirect=/mypage/courses");
    const wrapper = mountView(LoginView);
    await wrapper.find("input[name=loginId]").setValue("gumi01");
    await wrapper.find("input[name=password]").setValue("pw");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe("/mypage/courses"));
  });

  it("아이디나 비밀번호가 틀리면 오류를 보여준다", async () => {
    vi.mocked(authApi.login).mockRejectedValue(apiError(401, "LOGIN_FAILED"));
    await router.push("/login");
    const wrapper = mountView(LoginView);
    await wrapper.find("input[name=loginId]").setValue("gumi01");
    await wrapper.find("input[name=password]").setValue("wrong");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.find("[role=alert]").text()).toContain("맞지 않습니다");
    expect(router.currentRoute.value.name).toBe("login");
  });
});

describe("회원가입 화면", () => {
  beforeEach(async () => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    await router.push("/signup");
  });

  async function fill(wrapper: ReturnType<typeof mountView>) {
    await wrapper.find("input[name=loginId]").setValue("gumi01");
    await wrapper.find("input[name=password]").setValue("pw");
    await wrapper.find("input[name=passwordConfirm]").setValue("pw");
    await wrapper.find("input[name=nickname]").setValue("금오산지기");
  }

  const submitButton = (wrapper: ReturnType<typeof mountView>) =>
    wrapper.find("button[type=submit]").element as HTMLButtonElement;

  it("중복 확인을 통과해야 가입 버튼이 켜지고, 아이디를 바꾸면 다시 꺼진다", async () => {
    vi.mocked(membersApi.checkLoginId).mockResolvedValue(true);
    const wrapper = mountView(SignupView);
    await fill(wrapper);
    expect(submitButton(wrapper).disabled).toBe(true);

    await wrapper.find(".id-row button").trigger("click");
    await flushPromises();
    expect(submitButton(wrapper).disabled).toBe(false);

    await wrapper.find("input[name=loginId]").setValue("gumi02");
    expect(submitButton(wrapper).disabled).toBe(true);
  });

  it("가입하면 로그인 화면으로 간다", async () => {
    vi.mocked(membersApi.checkLoginId).mockResolvedValue(true);
    vi.mocked(membersApi.signup).mockResolvedValue({ memberId: 1 });
    const wrapper = mountView(SignupView);
    await fill(wrapper);
    await wrapper.find(".id-row button").trigger("click");
    await flushPromises();
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(membersApi.signup).toHaveBeenCalledWith({
      loginId: "gumi01",
      password: "pw",
      nickname: "금오산지기",
    });
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe("login"));
  });
});
