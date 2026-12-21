import { beforeEach, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createCourse, getCourse, updateCourse, type CourseDetail } from "@/api/courses";
import { getPlacePost, type PlacePostDetail } from "@/api/placePosts";
import router from "@/router";
import { useAuthStore } from "@/stores/auth";
import Maker from "../CourseMakerView.vue";

vi.mock("@/api/courses", () => ({
  createCourse: vi.fn(),
  getCourse: vi.fn(),
  updateCourse: vi.fn(),
}));
vi.mock("@/api/placePosts", () => ({ getPlacePost: vi.fn() }));

const post = {
  postId: 12,
  sidoCode: "47",
  category: "ATTRACTION",
  title: "금오산 올레길",
  placeName: "금오산",
  lat: 36.09,
  lng: 128.3,
} as PlacePostDetail;

const course: CourseDetail = {
  courseId: 7,
  title: "구미 산책",
  visibility: "PUBLIC",
  sidoCode: "47",
  hashtags: [],
  author: { memberId: 1, nickname: "여행자" },
  liked: false,
  viewCount: 0,
  score: 0,
  likeCount: 0,
  createdAt: "2026-12-21T10:00:00",
  updatedAt: "2026-12-21T10:00:00",
  items: [
    {
      dayNo: 1,
      visitOrder: 1,
      placeName: "구미역",
      lat: 36.12,
      lng: 128.33,
      visitTime: null,
      stayMinutes: null,
      memo: null,
    },
    {
      dayNo: 2,
      visitOrder: 1,
      placeName: "동락공원",
      lat: 36.1,
      lng: 128.4,
      visitTime: null,
      stayMinutes: null,
      memo: null,
    },
  ],
};

const global = { plugins: [router], stubs: { KakaoMap: true } };

beforeEach(() => {
  vi.resetAllMocks();
  window.scrollTo = vi.fn();
  setActivePinia(createPinia());
  const auth = useAuthStore();
  auth.token = "token";
  auth.member = {
    memberId: 1,
    loginId: "tester",
    nickname: "여행자",
    regionCode: null,
    role: "USER",
  };
  vi.mocked(getPlacePost).mockResolvedValue(post);
});

it("새 길은 장소와 시·도를 채운 상태로 열고 주소에서 placePostId를 지운다", async () => {
  await router.push("/course-maker?placePostId=12");
  const w = mount(Maker, { global, props: { placePostId: "12" } });
  await flushPromises();
  expect(router.currentRoute.value.query).toEqual({});

  await w.get(".meta input").setValue("구미 여행");
  vi.mocked(createCourse).mockResolvedValue(9);
  await w.get("form").trigger("submit");
  await flushPromises();

  expect(vi.mocked(createCourse).mock.calls[0]?.[0]).toMatchObject({
    sidoCode: "47",
    items: [{ dayNo: 1, visitOrder: 1, placeName: "금오산", lat: 36.09, lng: 128.3 }],
  });
  w.unmount();
});

it("기존 길은 마지막 일차 끝에 장소를 추가한다", async () => {
  vi.mocked(getCourse).mockResolvedValue(structuredClone(course));
  vi.mocked(updateCourse).mockResolvedValue(structuredClone(course));
  await router.push("/course-maker?courseId=7&placePostId=12");
  const w = mount(Maker, { global, props: { editId: "7", placePostId: "12" } });
  await flushPromises();
  expect(router.currentRoute.value.query).toEqual({ courseId: "7" });

  await w.get("form").trigger("submit");
  await flushPromises();

  expect(vi.mocked(updateCourse).mock.calls[0]?.[1].items).toEqual([
    expect.objectContaining({ dayNo: 1, visitOrder: 1, placeName: "구미역" }),
    expect.objectContaining({ dayNo: 2, visitOrder: 1, placeName: "동락공원" }),
    expect.objectContaining({ dayNo: 2, visitOrder: 2, placeName: "금오산" }),
  ]);
  w.unmount();
});
