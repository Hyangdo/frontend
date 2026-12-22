import { afterEach, expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import CopyLinkButton from "../CopyLinkButton.vue";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("지금 주소를 복사하고 잠깐 알린 뒤 원래 문구로 돌아온다", async () => {
  vi.useFakeTimers();
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  const w = mount(CopyLinkButton);
  await w.get("button").trigger("click");
  await flushPromises();

  expect(writeText).toHaveBeenCalledWith(location.href);
  expect(w.text()).toBe("복사했습니다");
  await vi.advanceTimersByTimeAsync(2000);
  expect(w.text()).toBe("링크 복사");
});

it("복사할 수 없으면 알린다", async () => {
  vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockRejectedValue(new Error()) } });
  const w = mount(CopyLinkButton);
  await w.get("button").trigger("click");
  await flushPromises();
  expect(w.text()).toBe("복사하지 못했습니다");
});
