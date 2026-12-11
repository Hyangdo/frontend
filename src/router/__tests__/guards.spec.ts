import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import App from "@/App.vue";
import type { Member } from "@/api/types";
import router from "@/router";
import { useAuthStore } from "@/stores/auth";

vi.mock("@/api/regions", () => ({
  getSidoList: vi.fn().mockResolvedValue([]),
  getSigunguList: vi.fn().mockResolvedValue([]),
  resolveRegion: vi.fn().mockRejectedValue(new Error("no backend")),
}));

// jsdom에는 scrollTo가 없다. 라우터의 scrollBehavior가 부른다.
window.scrollTo = vi.fn();

const member: Member = {
  memberId: 3,
  loginId: "gumi01",
  nickname: "금오산지기",
  regionCode: null,
  role: "USER",
};

function signIn(role: Member["role"]) {
  const auth = useAuthStore();
  auth.token = "token";
  auth.member = { ...member, role };
}

describe("라우터 접근 제어", () => {
  beforeEach(async () => {
    localStorage.clear();
    setActivePinia(createPinia());
    await router.push("/");
  });

  it("회원 전용 화면은 로그인으로 보내고 원래 경로를 남긴다", async () => {
    await router.push("/mypage/courses");
    expect(router.currentRoute.value.name).toBe("login");
    expect(router.currentRoute.value.query.redirect).toBe("/mypage/courses");
  });

  it("운영자 화면은 일반 회원을 홈으로 보낸다", async () => {
    signIn("USER");
    await router.push("/admin/notices/new");
    expect(router.currentRoute.value.name).toBe("home");

    signIn("ADMIN");
    await router.push("/admin/notices/new");
    expect(router.currentRoute.value.name).toBe("notice-new");
  });

  it("로그인한 회원은 로그인·회원가입 화면에 들어가지 않는다", async () => {
    signIn("USER");
    await router.push("/login");
    expect(router.currentRoute.value.name).toBe("home");
  });

  it("/brag-posts/new는 상세가 아니라 작성 화면이다", async () => {
    signIn("USER");
    await router.push("/brag-posts/new");
    expect(router.currentRoute.value.name).toBe("brag-post-new");
  });

  it("없는 경로는 찾을 수 없는 페이지로 간다", async () => {
    await router.push("/nowhere/at/all");
    expect(router.currentRoute.value.name).toBe("not-found");
  });

  it("공통 레이아웃이 메뉴와 화면을 함께 그린다", async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    await router.push("/course-maker");
    const wrapper = mount(App, { global: { plugins: [pinia, router] } });
    await router.isReady();
    await vi.dynamicImportSettled();

    expect(wrapper.find("nav").text()).toContain("자유게시판");
    expect(wrapper.text()).toContain("로그인");
    expect(wrapper.find("main").text()).toContain("SCR-06");
  });
});
