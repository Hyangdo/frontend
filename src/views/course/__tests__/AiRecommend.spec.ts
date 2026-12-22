import { beforeEach, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { recommendCourse } from "@/api/ai";
import { createCourse } from "@/api/courses";
import router from "@/router";
import { apiError, signIn } from "@/test/helpers";
import Maker from "../CourseMakerView.vue";

vi.mock("@/api/ai", () => ({ recommendCourse: vi.fn() }));
vi.mock("@/api/courses", () => ({ createCourse: vi.fn(), getCourse: vi.fn() }));

const place = { lat: 36.1, lng: 128.3, visitTime: null, stayMinutes: null };
const result = {
  comment: "이동이 짧도록 골랐습니다.",
  title: "부모님과 구미 이틀",
  hashtags: ["부모님", "산책"],
  items: [
    { ...place, dayNo: 1, visitOrder: 1, placeName: "금오산", memo: "케이블카" },
    { ...place, dayNo: 2, visitOrder: 1, placeName: "중앙시장", memo: null },
  ],
};

beforeEach(async () => {
  vi.resetAllMocks();
  window.scrollTo = vi.fn();
  setActivePinia(createPinia());
  signIn({ loginId: "t" });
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

  // 비어 있던 제목과 해시태그는 AI 제안으로 채운다.
  expect((w.get(".meta input").element as HTMLInputElement).value).toBe("부모님과 구미 이틀");

  // 다시 추천: 확인 창 없이 지금 길을 함께 보낸다.
  const confirm = vi.spyOn(window, "confirm");
  await w.get(".meta input").setValue("내가 정한 제목");
  await w.get("textarea[name=prompt]").setValue("맛집 위주로");
  await w
    .findAll("button")
    .find((b) => b.text() === "다시 추천")!
    .trigger("click");
  await flushPromises();
  expect(recommendCourse).toHaveBeenLastCalledWith({
    sidoCode: "47",
    days: 2,
    prompt: "맛집 위주로",
    previousItems: [
      { dayNo: 1, placeName: "금오산" },
      { dayNo: 2, placeName: "중앙시장" },
    ],
  });
  expect(confirm).not.toHaveBeenCalled();
  expect((w.get(".meta input").element as HTMLInputElement).value).toBe("내가 정한 제목");

  await w.get("form").trigger("submit");
  await flushPromises();
  expect(vi.mocked(createCourse).mock.calls[0]?.[0]).toMatchObject({
    title: "내가 정한 제목",
    hashtags: ["부모님", "산책"],
  });
  expect(vi.mocked(createCourse).mock.calls[0]?.[0].items).toEqual([
    expect.objectContaining({ dayNo: 1, visitOrder: 1, placeName: "금오산", memo: "케이블카" }),
    expect.objectContaining({ dayNo: 2, visitOrder: 1, placeName: "중앙시장" }),
  ]);
  w.unmount();
});

it("AI에 연결할 수 없으면 안내하고 편집 중이던 내용은 그대로 둔다", async () => {
  vi.mocked(recommendCourse).mockRejectedValue(apiError(503, "AI_UNAVAILABLE", "연결 실패"));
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

it("담은 장소가 있으면 AI를 부르기 전에 묻고, 취소하면 부르지 않는다. 일차 수는 창에서 고른다", async () => {
  vi.mocked(recommendCourse).mockResolvedValue(structuredClone(result));
  const w = await openPanel();
  await w.get(".meta select").setValue("47");
  w.getComponent({ name: "KakaoMap" }).vm.$emit("select", { lat: 36.1, lng: 128.3 });
  await w.get('[aria-label="장소 이름"]').setValue("구미역");
  await w.get(".add").trigger("click");
  await w.get("textarea[name=prompt]").setValue("조용한 곳");
  await w.get("select[name=days]").setValue("3");

  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValue(true);
  const ask = () =>
    w
      .findAll("button")
      .find((b) => b.text() === "추천 받기")!
      .trigger("click");
  await ask();
  await flushPromises();
  expect(confirm).toHaveBeenCalledOnce();
  expect(recommendCourse).not.toHaveBeenCalled();

  await ask();
  await flushPromises();
  expect(recommendCourse).toHaveBeenCalledWith({ sidoCode: "47", days: 3, prompt: "조용한 곳" });

  // 추천받은 뒤 직접 고쳤으면 다시 추천 전에 한 번 묻는다.
  confirm.mockClear();
  await w.get("article textarea").setValue("내가 쓴 메모");
  await w.get("textarea[name=prompt]").setValue("맛집 위주로");
  await w
    .findAll("button")
    .find((b) => b.text() === "다시 추천")!
    .trigger("click");
  await flushPromises();
  expect(confirm).toHaveBeenCalledOnce();
  expect(confirm.mock.calls[0]?.[0]).toContain("직접 고친");
  w.unmount();
});

it("조건 버튼은 조건 글에 덧붙이고, 음성 인식이 없는 브라우저에서는 마이크를 숨긴다", async () => {
  const w = await openPanel();
  expect(w.find(".mic").exists()).toBe(false);
  const quick = (text: string) => w.findAll(".quick .chip").find((b) => b.text() === `+ ${text}`)!;
  await quick("부모님과").trigger("click");
  await quick("맛집 위주").trigger("click");
  await quick("부모님과").trigger("click");
  expect((w.get("textarea[name=prompt]").element as HTMLTextAreaElement).value).toBe(
    "부모님과, 맛집 위주",
  );
  w.unmount();
});

it("말로 입력하면 적어 둔 글 뒤에 들은 문장을 이어 붙인다", async () => {
  // 브라우저의 음성 인식을 흉내 낸다. start하면 한 문장을 들려주고 끝낸다.
  class FakeRecognizer {
    static last: FakeRecognizer;
    lang = "";
    interimResults = false;
    continuous = true;
    onresult: ((event: unknown) => void) | null = null;
    onerror: ((event: { error: string }) => void) | null = null;
    onend: (() => void) | null = null;
    start = vi.fn(() => {
      FakeRecognizer.last = this;
    });
    stop = vi.fn(() => this.onend?.());
    abort = vi.fn();
  }
  vi.stubGlobal("webkitSpeechRecognition", FakeRecognizer);
  const w = await openPanel();
  await w.get("textarea[name=prompt]").setValue("부모님과");
  await w.get(".mic").trigger("click");
  expect(w.get(".mic").text()).toContain("듣는 중");
  expect(FakeRecognizer.last.lang).toBe("ko-KR");

  FakeRecognizer.last.onresult?.({
    results: [Object.assign([{ transcript: " 많이 걷지 않는 길 " }], { isFinal: true })],
  });
  FakeRecognizer.last.onend?.();
  await flushPromises();
  expect((w.get("textarea[name=prompt]").element as HTMLTextAreaElement).value).toBe(
    "부모님과 많이 걷지 않는 길",
  );
  expect(w.get(".mic").text()).toContain("말로 입력");

  // 권한이 없으면 안내한다. 글 입력은 그대로 쓸 수 있다.
  await w.get(".mic").trigger("click");
  FakeRecognizer.last.onerror?.({ error: "not-allowed" });
  FakeRecognizer.last.onend?.();
  await flushPromises();
  expect(w.text()).toContain("마이크 사용을 허용해 주세요");
  w.unmount();
  vi.unstubAllGlobals();
});
