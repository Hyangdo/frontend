import { beforeEach, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { AxiosError, AxiosHeaders } from "axios";
import { createPinia, setActivePinia } from "pinia";
import { recommendCourse } from "@/api/ai";
import { createCourse } from "@/api/courses";
import router from "@/router";
import { useAuthStore } from "@/stores/auth";
import Maker from "../CourseMakerView.vue";

vi.mock("@/api/ai", () => ({ recommendCourse: vi.fn() }));
vi.mock("@/api/courses", () => ({ createCourse: vi.fn(), getCourse: vi.fn() }));

const place = { lat: 36.1, lng: 128.3, visitTime: null, stayMinutes: null };
const result = {
  comment: "이동이 짧도록 골랐습니다.",
  items: [
    { ...place, dayNo: 1, visitOrder: 1, placeName: "금오산", memo: "케이블카" },
    { ...place, dayNo: 2, visitOrder: 1, placeName: "중앙시장", memo: null },
  ],
};

beforeEach(async () => {
  vi.resetAllMocks();
  window.scrollTo = vi.fn();
  setActivePinia(createPinia());
  const auth = useAuthStore();
  auth.token = "token";
  auth.member = { memberId: 1, loginId: "t", nickname: "여행자", regionCode: null, role: "USER" };
  await router.push("/course-maker");
});

async function openPanel() {
  const w = mount(Maker, { global: { plugins: [router], stubs: { KakaoMap: true } } });
  await flushPromises();
  await w
    .findAll("button")
    .find((b) => b.text() === "AI 추천 받기")!
    .trigger("click");
  return w;
}

it("시·도와 일차 수로 추천을 받아 장소 목록을 채우고 그대로 저장한다", async () => {
  vi.mocked(recommendCourse).mockResolvedValue(structuredClone(result));
  vi.mocked(createCourse).mockResolvedValue(9);
  const w = await openPanel();
  await w.get(".meta select").setValue("47");
  await w
    .findAll("button")
    .find((b) => b.text().includes("날짜 추가"))!
    .trigger("click");
  await w.get("textarea[name=prompt]").setValue("부모님과 걷기 편한 길");
  await w
    .findAll("button")
    .find((b) => b.text() === "추천 받기")!
    .trigger("click");
  await flushPromises();

  expect(recommendCourse).toHaveBeenCalledWith({
    sidoCode: "47",
    days: 2,
    prompt: "부모님과 걷기 편한 길",
  });
  expect(w.text()).toContain("이동이 짧도록 골랐습니다.");

  await w.get(".meta input").setValue("AI 추천 길");
  await w.get("form").trigger("submit");
  await flushPromises();
  expect(vi.mocked(createCourse).mock.calls[0]?.[0].items).toEqual([
    expect.objectContaining({ dayNo: 1, visitOrder: 1, placeName: "금오산", memo: "케이블카" }),
    expect.objectContaining({ dayNo: 2, visitOrder: 1, placeName: "중앙시장" }),
  ]);
  w.unmount();
});

it("AI에 연결할 수 없으면 안내하고 편집 중이던 내용은 그대로 둔다", async () => {
  const headers = new AxiosHeaders();
  vi.mocked(recommendCourse).mockRejectedValue(
    new AxiosError("error", "503", { headers }, null, {
      status: 503,
      statusText: "",
      headers,
      config: { headers },
      data: { code: "AI_UNAVAILABLE", message: "연결 실패" },
    }),
  );
  const w = await openPanel();
  await w.get(".meta input").setValue("내 길");
  await w.get(".meta select").setValue("47");
  await w.get("textarea[name=prompt]").setValue("조용한 곳");
  await w
    .findAll("button")
    .find((b) => b.text() === "추천 받기")!
    .trigger("click");
  await flushPromises();

  expect(w.text()).toContain("AI에 연결할 수 없습니다");
  expect((w.get(".meta input").element as HTMLInputElement).value).toBe("내 길");
  w.unmount();
});
