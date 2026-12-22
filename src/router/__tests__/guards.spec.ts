import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import App from "@/App.vue";
import type { Member } from "@/api/types";
import router from "@/router";
import { useAuthStore } from "@/stores/auth";

// jsdom에는 scrollTo가 없다. 라우터의 scrollBehavior가 부른다.
window.scrollTo = vi.fn();
// jsdom에는 ResizeObserver도 없다. 상단바가 자기 높이를 재는 데 쓴다.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    disconnect() {}
  },
);

const member: Member = {
  memberId: 3,
  loginId: "gumi01",
  nickname: "금오산지기",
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

    expect(wrapper.find("nav").text()).toBe("랭킹나만의 길 만들기게시판공지");
    expect(wrapper.text()).toContain("로그인");
    expect(wrapper.find("main").text()).toContain("인기 길");
  });

  it("로그인하면 닉네임을 눌러 나의 공간·내 정보·로그아웃 메뉴를 열고, Esc로 닫는다", async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    signIn("USER");
    await router.push("/ranking");
    // isVisible은 문서에 붙어 있어야 숨김 여부를 바르게 본다.
    const wrapper = mount(App, { global: { plugins: [pinia, router] }, attachTo: document.body });
    await router.isReady();

    const button = wrapper.find("button.me");
    const menu = wrapper.find("#account-menu");
    expect(button.text()).toContain("금오산지기");
    expect(menu.isVisible()).toBe(false);

    await button.trigger("click");
    expect(button.attributes("aria-expanded")).toBe("true");
    expect(menu.isVisible()).toBe(true);
    expect(menu.findAll("a, button").map((item) => item.text())).toEqual([
      "나의 공간",
      "내 정보",
      "로그아웃",
    ]);

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await flushPromises();
    expect(menu.isVisible()).toBe(false);
    wrapper.unmount();
  });
});

it("지역 탭은 전체와 권역 6개를 보여주고, 권역을 고르면 그 안의 시·도로 좁힐 수 있다", async () => {
  const pinia = createPinia();
  setActivePinia(pinia);
  await router.push("/ranking?tab=place&page=3");
  const wrapper = mount(App, { global: { plugins: [pinia, router] } });
  const regions = wrapper.get('nav[aria-label="권역 선택"]');
  expect(regions.findAll("a").map((a) => a.text())).toEqual([
    "전체",
    "수도권",
    "강원",
    "충청",
    "전라",
    "경상",
    "제주",
  ]);
  expect(wrapper.find('nav[aria-label="시·도 선택"]').exists()).toBe(false);

  // 권역을 바꾸면 다른 조건은 두고 첫 쪽으로 돌아간다.
  const link = regions.findAll("a").find((a) => a.text() === "경상")!;
  expect(router.resolve(link.attributes("href")!).query).toEqual({
    tab: "place",
    region: "gyeongsang",
  });
  await router.push(link.attributes("href")!);
  await flushPromises();
  const sidos = wrapper.get('nav[aria-label="시·도 선택"]');
  expect(sidos.findAll("a").map((a) => a.text())).toEqual([
    "경상 전체",
    "부산",
    "대구",
    "울산",
    "경북",
    "경남",
  ]);
  const gyeongbuk = sidos.findAll("a").find((a) => a.text() === "경북")!;
  expect(router.resolve(gyeongbuk.attributes("href")!).query).toEqual({
    tab: "place",
    region: "gyeongsang",
    sido: "47",
  });

  // 시·도가 하나뿐인 권역은 시·도 줄이 없다. 예전 주소(?sido=)만 있어도 권역을 찾아 표시한다.
  await router.push("/ranking?region=jeju");
  await flushPromises();
  expect(wrapper.find('nav[aria-label="시·도 선택"]').exists()).toBe(false);
  await router.push("/ranking?sido=47");
  await flushPromises();
  expect(wrapper.get('nav[aria-label="권역 선택"] a[aria-current]').text()).toBe("경상");
  expect(wrapper.get('nav[aria-label="시·도 선택"] a[aria-current]').text()).toBe("경북");
  wrapper.unmount();
});
