import { beforeEach, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { recommendCourse } from "@/api/ai";
import router from "@/router";
import { signIn } from "@/test/helpers";
import { readDraft } from "@/views/course/courseDraft";
import HomeAiAsk from "../HomeAiAsk.vue";

vi.mock("@/api/ai", () => ({ recommendCourse: vi.fn() }));

const item = { lat: 33.4, lng: 126.9, visitTime: null, stayMinutes: null, memo: null };

beforeEach(async () => {
  vi.resetAllMocks();
  localStorage.clear();
  setActivePinia(createPinia());
  await router.push("/");
});

const mountAsk = () => mount(HomeAiAsk, { global: { plugins: [router] } });

it("로그인하지 않았으면 문장을 주소에 실어 로그인으로 보낸다", async () => {
  const w = mountAsk();
  await w.get("input").setValue("부모님과 여유롭게");
  await w.get("form").trigger("submit");
  await flushPromises();

  expect(recommendCourse).not.toHaveBeenCalled();
  expect(router.currentRoute.value.name).toBe("login");
  const back = router.resolve(router.currentRoute.value.query.redirect as string);
  expect(back.query).toEqual({ ai: "부모님과 여유롭게", aiSido: "50", aiDays: "2" });
});

it("받은 길을 노선도로 보여 주고, 길 만들기의 쓰다 만 길로 넘긴다", async () => {
  signIn();
  vi.mocked(recommendCourse).mockResolvedValue({
    comment: "이동이 짧게 골랐습니다.",
    title: "부모님과 제주 이틀",
    hashtags: ["부모님"],
    items: [
      { ...item, dayNo: 2, visitOrder: 1, placeName: "협재해수욕장" },
      { ...item, dayNo: 1, visitOrder: 1, placeName: "성산일출봉" },
    ],
  });
  const w = mountAsk();
  await w.get("input").setValue("부모님과");
  await w.get("form").trigger("submit");
  await flushPromises();

  expect(recommendCourse).toHaveBeenCalledWith({ sidoCode: "50", days: 2, prompt: "부모님과" });
  expect(w.findAll(".stops li").map((stop) => stop.text())).toEqual(["성산일출봉", "협재해수욕장"]);

  await w.get(".answer button").trigger("click");
  await flushPromises();
  expect(readDraft()).toMatchObject({ title: "부모님과 제주 이틀", sidoCode: "50" });
  expect(router.currentRoute.value.name).toBe("course-maker");
});
