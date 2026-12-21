import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { AxiosError, AxiosHeaders } from "axios";
import { createPinia, setActivePinia } from "pinia";
import {
  createPlacePost,
  deletePlacePost,
  getPlacePost,
  type PlacePostDetail,
} from "@/api/placePosts";
import KakaoMap from "@/components/KakaoMap.vue";
import router from "@/router";
import { useAuthStore } from "@/stores/auth";
import Detail from "../PlacePostDetailView.vue";
import Form from "../PlacePostFormView.vue";

vi.mock("@/api/placePosts", () => ({
  createPlacePost: vi.fn(),
  getPlacePost: vi.fn(),
  updatePlacePost: vi.fn(),
  deletePlacePost: vi.fn(),
  setPlacePostLike: vi.fn(),
}));
vi.mock("@/api/courses", () => ({ listCourses: vi.fn() }));

const post: PlacePostDetail = {
  postId: 12,
  sidoCode: "47",
  category: "SPECIALTY",
  title: "구미 사과",
  content: "달고 아삭합니다.",
  placeName: "구미 농협",
  lat: 36.1,
  lng: 128.3,
  author: { memberId: 1, nickname: "금오산지기" },
  viewCount: 3,
  likeCount: 0,
  score: 3,
  liked: false,
  createdAt: "2026-12-22T09:30:00",
  updatedAt: "2026-12-22T09:30:00",
};

const global = { plugins: [router], stubs: { KakaoMap: true } };

function signIn(memberId: number, role: "USER" | "ADMIN" = "USER") {
  const auth = useAuthStore();
  auth.token = "token";
  auth.member = { memberId, loginId: "tester", nickname: "여행자", regionCode: null, role };
}

function notFound() {
  const headers = new AxiosHeaders();
  return new AxiosError("error", "404", { headers }, null, {
    status: 404,
    statusText: "",
    headers,
    config: { headers },
    data: { code: "NOT_FOUND", message: "없음" },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  window.scrollTo = vi.fn();
  localStorage.clear();
  setActivePinia(createPinia());
  vi.mocked(getPlacePost).mockResolvedValue(structuredClone(post));
});

describe("장소 추천 글 상세", () => {
  it("작성자가 아니면 수정·삭제가 보이지 않고, 특산물은 판매처로 표시한다", async () => {
    signIn(2);
    await router.push("/place-posts/12");
    const w = mount(Detail, { global });
    await flushPromises();

    expect(w.text()).toContain("판매처: 구미 농협");
    expect(w.text()).not.toContain("수정");
    expect(w.text()).not.toContain("삭제");
  });

  it("작성자가 삭제하면 게시판 장소 추천 탭으로 간다", async () => {
    signIn(1);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    await router.push("/place-posts/12");
    const w = mount(Detail, { global });
    await flushPromises();
    await w
      .findAll("button")
      .find((b) => b.text() === "삭제")!
      .trigger("click");
    await flushPromises();

    expect(deletePlacePost).toHaveBeenCalledWith(12);
    await vi.waitFor(() => expect(router.currentRoute.value.query.tab).toBe("place"));
  });

  it("없는 글이면 찾을 수 없다고 안내한다", async () => {
    vi.mocked(getPlacePost).mockRejectedValue(notFound());
    await router.push("/place-posts/99");
    const w = mount(Detail, { global });
    await flushPromises();

    expect(w.text()).toContain("찾을 수 없는 글");
  });
});

describe("장소 추천 글 작성·수정", () => {
  it("장소를 정해야 등록할 수 있고, 등록하면 상세로 간다", async () => {
    signIn(1);
    vi.mocked(createPlacePost).mockResolvedValue(12);
    await router.push("/place-posts/new");
    const w = mount(Form, { global });
    await w.find("select[name=sidoCode]").setValue("47");
    await w.find("select[name=category]").setValue("ATTRACTION");
    await w.find("input[name=title]").setValue("금오산 올레길");
    await w.find("textarea[name=content]").setValue("평탄한 길입니다.");
    await w.find("input[name=placeName]").setValue("금오산");
    const submit = () => w.find("button[type=submit]").element as HTMLButtonElement;
    expect(submit().disabled).toBe(true);

    w.findComponent(KakaoMap).vm.$emit("select", { lat: 36.09, lng: 128.3 });
    await flushPromises();
    expect(submit().disabled).toBe(false);
    await w.find("form").trigger("submit");
    await flushPromises();

    expect(createPlacePost).toHaveBeenCalledWith({
      sidoCode: "47",
      category: "ATTRACTION",
      title: "금오산 올레길",
      content: "평탄한 길입니다.",
      placeName: "금오산",
      lat: 36.09,
      lng: 128.3,
    });
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe("/place-posts/12"));
  });

  it("작성자가 아니면 수정 화면에서 상세로 돌려보낸다", async () => {
    signIn(2);
    await router.push("/place-posts/12/edit");
    mount(Form, { global });
    await flushPromises();

    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe("place-post-detail"));
  });
});
