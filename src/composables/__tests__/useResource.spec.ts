import { expect, it, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import { AxiosError, AxiosHeaders } from "axios";
import { defineComponent, h, ref } from "vue";
import { useResource } from "../useResource";

function notFoundError() {
  const headers = new AxiosHeaders();
  return new AxiosError("error", "404", { headers }, null, {
    status: 404,
    statusText: "",
    headers,
    config: { headers },
    data: { code: "NOT_FOUND", message: "없음" },
  });
}

/** 컴포저블을 컴포넌트 안에서 돌리고 결과를 꺼낸다. */
function run<T>(id: () => unknown, load: (id: number, signal: AbortSignal) => Promise<T>) {
  let result!: ReturnType<typeof useResource<T>>;
  const wrapper = mount(
    defineComponent({
      setup() {
        result = useResource(id, load, { fallback: "불러오지 못했습니다." });
        return () => h("div");
      },
    }),
  );
  return { result, wrapper };
}

it("번호로 불러오고, 번호가 바뀌면 다시 불러온다", async () => {
  const id = ref<string>("7");
  const load = vi.fn((n: number) => Promise.resolve({ n }));
  const { result } = run(() => id.value, load);
  expect(result.loading.value).toBe(true);
  await flushPromises();
  expect(result.data.value).toEqual({ n: 7 });
  expect(result.loading.value).toBe(false);

  id.value = "8";
  await flushPromises();
  expect(result.data.value).toEqual({ n: 8 });
});

it("번호가 없으면 아무것도 하지 않고, 숫자가 아니거나 404면 없는 글이다", async () => {
  const load = vi.fn().mockRejectedValue(notFoundError());
  const idle = run(() => undefined, load).result;
  await flushPromises();
  expect(load).not.toHaveBeenCalled();
  expect(idle.notFound.value).toBe(false);

  const invalid = run(() => "abc", load).result;
  await flushPromises();
  expect(load).not.toHaveBeenCalled();
  expect(invalid.notFound.value).toBe(true);

  const missing = run(() => "9", load).result;
  await flushPromises();
  expect(missing.notFound.value).toBe(true);
  expect(missing.error.value).toBe("");
});

it("다른 오류는 문구를 남기고 다시 시도할 수 있다. 화면을 떠나면 요청을 취소한다", async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce("ok");
  const { result, wrapper } = run(() => "3", load);
  await flushPromises();
  expect(result.error.value).toBe("불러오지 못했습니다.");

  result.reload();
  await flushPromises();
  expect(result.data.value).toBe("ok");
  expect(result.error.value).toBe("");

  let signal!: AbortSignal;
  const slow = run(
    () => "4",
    (_n, s) => {
      signal = s;
      return new Promise<string>(() => {});
    },
  );
  slow.wrapper.unmount();
  expect(signal.aborted).toBe(true);
  wrapper.unmount();
});
