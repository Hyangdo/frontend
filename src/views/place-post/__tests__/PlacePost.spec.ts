import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import {
  createPlacePost,
  deletePlacePost,
  getPlacePost,
  type PlacePostDetail,
} from "@/api/placePosts";
import { draftPlacePost } from "@/api/ai";
import { listCourses } from "@/api/courses";
import KakaoMap from "@/components/KakaoMap.vue";
import router from "@/router";
import { apiError, signIn } from "@/test/helpers";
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
vi.mock("@/api/ai", () => ({ draftPlacePost: vi.fn() }));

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

const notFound = () => apiError(404, "NOT_FOUND", "없음");

beforeEach(() => {
  vi.resetAllMocks();
  window.scrollTo = vi.fn();
  localStorage.clear();
  setActivePinia(createPinia());
  vi.mocked(getPlacePost).mockResolvedValue(structuredClone(post));
});

describe("장소 추천 글 상세", () => {
  it("작성자가 아니면 수정·삭제가 보이지 않고, 특산물은 판매처로 표시한다", async () => {
    signIn({ memberId: 2 });
    await router.push("/place-posts/12");
    const w = mount(Detail, { global });
    await flushPromises();

    expect(w.text()).toContain("판매처: 구미 농협");
    expect(w.text()).not.toContain("수정");
    expect(w.text()).not.toContain("삭제");
  });

  it("작성자가 삭제하면 게시판 장소 추천 탭으로 간다", async () => {
    signIn({ memberId: 1 });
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
    signIn({ memberId: 1 });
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
    signIn({ memberId: 2 });
    await router.push("/place-posts/12/edit");
    mount(Form, { global });
    await flushPromises();

    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe("place-post-detail"));
  });
});

describe("이 장소가 담긴 길과 AI 초안", () => {
  it("상세는 이 장소가 담긴 길을 인기순 3개까지 보여준다", async () => {
    vi.mocked(listCourses).mockResolvedValue({
      items: [
        {
          courseId: 7,
          title: "구미 먹거리 길",
          sidoCode: "47",
          visibility: "PUBLIC",
          hashtags: [],
          items: [],
          author: { memberId: 3, nickname: "금오산지기" },
          likeCount: 2,
          viewCount: 0,
          score: 10,
          createdAt: "2026-12-22T09:30:00",
          updatedAt: "2026-12-22T09:30:00",
        },
      ],
      page: 1,
      size: 3,
      totalCount: 1,
    });
    await router.push("/place-posts/12");
    const w = mount(Detail, { global });
    await flushPromises();

    expect(listCourses).toHaveBeenCalledWith({ placePostId: 12, sort: "score", size: 3 });
    expect(w.get(".related").text()).toContain("구미 먹거리 길");
    expect(w.get(".related a").attributes("href")).toBe("/courses/7");
  });

  it("AI 초안은 분류, 이름, 특징을 보내고 제목과 소개 내용을 채운다", async () => {
    signIn({ memberId: 1 });
    vi.mocked(draftPlacePost).mockResolvedValue({
      title: "든든한 아침 국밥",
      content: "양이 많습니다.",
    });
    await router.push("/place-posts/new");
    const w = mount(Form, { global });
    const draftButton = () =>
      w.findAll("button").find((b) => b.text() === "AI로 초안 쓰기")!.element as HTMLButtonElement;
    await w.find("select[name=category]").setValue("FOOD");
    await w.find("input[name=placeName]").setValue(" 역전 국밥 ");
    expect(draftButton().disabled).toBe(true);
    await w.find("input[name=hint]").setValue("아침 일찍 열고 양이 많다");
    await w
      .findAll("button")
      .find((b) => b.text() === "AI로 초안 쓰기")!
      .trigger("click");
    await flushPromises();

    expect(draftPlacePost).toHaveBeenCalledWith({
      category: "FOOD",
      placeName: "역전 국밥",
      hint: "아침 일찍 열고 양이 많다",
    });
    expect((w.find("input[name=title]").element as HTMLInputElement).value).toBe(
      "든든한 아침 국밥",
    );
    expect((w.find("textarea[name=content]").element as HTMLTextAreaElement).value).toBe(
      "양이 많습니다.",
    );
    expect(w.text()).toContain("사실과 다른 내용이 없는지 확인");

    // 실패하면 안내만 하고 쓰던 내용은 그대로 둔다.
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.mocked(draftPlacePost).mockRejectedValue(
      apiError(503, "AI_UNAVAILABLE", "AI를 쓸 수 없습니다."),
    );
    await w
      .findAll("button")
      .find((b) => b.text() === "AI로 초안 쓰기")!
      .trigger("click");
    await flushPromises();
    expect(w.text()).toContain("AI를 쓸 수 없습니다.");
    expect((w.find("input[name=title]").element as HTMLInputElement).value).toBe(
      "든든한 아침 국밥",
    );
  });
});
