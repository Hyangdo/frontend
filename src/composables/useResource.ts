import axios from "axios";
import { computed, ref, watch, type Ref, type WatchSource } from "vue";
import { toApiError } from "@/api/http";

interface Options<T> {
  /** 서버가 이유를 주지 않았을 때 보여줄 문구 */
  fallback: string;
  /** 번호가 바뀌거나 다시 불러올 때 화면 상태를 되돌린다. */
  onReset?: () => void;
  /** 받아온 직후에 한다. 폼에 값을 채우거나 권한을 확인할 때 쓴다. */
  onLoaded?: (data: T) => void | Promise<void>;
  /** 값이 바뀌면 다시 불러올 것들(예: 로그인한 회원) */
  deps?: WatchSource[];
}

/**
 * 주소의 번호로 글 하나를 불러온다.
 * 번호가 없으면(새 글 작성) 아무것도 하지 않고, 번호가 양의 정수가 아니거나 서버가 404를 주면 notFound다.
 * 번호가 바뀌거나 화면을 떠나면 진행 중인 요청을 취소한다.
 */
export function useResource<T>(
  id: () => unknown,
  load: (id: number, signal: AbortSignal) => Promise<T>,
  options: Options<T>,
) {
  const data = ref<T>() as Ref<T | undefined>;
  const error = ref("");
  const notFound = ref(false);
  const pending = ref(false);
  const retry = ref(0);

  watch(
    [id, retry, ...(options.deps ?? [])],
    async ([param], _, cleanup) => {
      data.value = undefined;
      error.value = "";
      notFound.value = false;
      pending.value = false;
      options.onReset?.();
      if (param === undefined || param === null) return;
      if (typeof param !== "string" || !/^[1-9]\d*$/.test(param)) {
        notFound.value = true;
        return;
      }
      const controller = new AbortController();
      cleanup(() => controller.abort());
      pending.value = true;
      try {
        const result = await load(Number(param), controller.signal);
        if (controller.signal.aborted) return;
        await options.onLoaded?.(result);
        if (!controller.signal.aborted) data.value = result;
      } catch (e) {
        if (controller.signal.aborted) return;
        if (axios.isAxiosError(e) && e.response?.status === 404) notFound.value = true;
        else error.value = toApiError(e)?.message ?? options.fallback;
      } finally {
        if (!controller.signal.aborted) pending.value = false;
      }
    },
    { immediate: true },
  );

  return {
    data,
    error,
    notFound,
    /** 번호가 있고 아직 결과가 없다. */
    loading: computed(() => pending.value),
    reload: () => {
      retry.value++;
    },
  };
}
