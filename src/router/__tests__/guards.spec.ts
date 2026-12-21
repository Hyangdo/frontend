import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import App from "@/App.vue";
import type { Member } from "@/api/types";
import router from "@/router";
import { useAuthStore } from "@/stores/auth";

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
    await router.push("/course-maker?courseId=7&placePostId=2");
    expect(router.currentRoute.value.name).toBe("login");
    expect(router.currentRoute.value.query.redirect).toBe("/course-maker?courseId=7&placePostId=2");
  });

  it("운영자 화면은 일반 회원을 홈으로 보낸다", async () => {
    signIn("USER");
    await router.push("/notices/new");
    expect(router.currentRoute.value.name).toBe("home");

    signIn("ADMIN");
    await router.push("/notices/new");
    expect(router.currentRoute.value.name).toBe("notice-new");
  });

  it("로그인한 회원은 로그인·회원가입 화면에 들어가지 않는다", async () => {
    signIn("USER");
    await router.push("/login");
    expect(router.currentRoute.value.name).toBe("home");
  });

  it("/place-posts/new는 상세가 아니라 작성 화면이다", async () => {
    signIn("USER");
    await router.push("/place-posts/new");
    expect(router.currentRoute.value.name).toBe("place-post-new");
  });

  it("없는 경로는 찾을 수 없는 페이지로 간다", async () => {
    await router.push("/nowhere/at/all");
    expect(router.currentRoute.value.name).toBe("not-found");
  });

  it("공통 레이아웃이 메뉴와 화면을 함께 그린다", async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    await router.push("/ranking");
    const wrapper = mount(App, { global: { plugins: [pinia, router] } });
    await router.isReady();
    await vi.dynamicImportSettled();

    expect(wrapper.find("nav").text()).toBe("홈랭킹길 만들기게시판공지");
    expect(wrapper.text()).toContain("로그인");
    expect(wrapper.find("main").text()).toContain("SCR-02");
  });
});

it("시·도 17개와 전체를 표시하고 지역 변경 시 검색 조건을 유지하면서 페이지를 초기화한다", async () => {
  const pinia = createPinia();
  setActivePinia(pinia);
  await router.push("/ranking?tab=place&page=3");
  const wrapper = mount(App, { global: { plugins: [pinia, router] } });
  const tabs = wrapper.get('nav[aria-label="시·도 선택"]');
  expect(tabs.findAll("a")).toHaveLength(18);
  const link = tabs.findAll("a").find((a) => a.text() === "경북")!;
  expect(router.resolve(link.attributes("href")!).query).toEqual({
    tab: "place",
    sido: "47",
  });
  wrapper.unmount();
});
