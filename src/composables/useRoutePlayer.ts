import { computed, onBeforeUnmount, ref } from "vue";

/**
 * 길의 장소를 방문 순서대로 하나씩 넘기는 재생기.
 * 시작하면 첫 장소부터 일정한 간격으로 다음 장소로 가고, 마지막 장소를 보여준 뒤 스스로 멈춘다.
 */
export function useRoutePlayer<T>(stops: () => T[], intervalMs = 2500) {
  const index = ref(-1);
  let timer: ReturnType<typeof setInterval> | undefined;

  function stop() {
    clearInterval(timer);
    timer = undefined;
    index.value = -1;
  }

  function play() {
    stop();
    if (stops().length === 0) return;
    index.value = 0;
    timer = setInterval(() => {
      if (index.value + 1 >= stops().length) stop();
      else index.value += 1;
    }, intervalMs);
  }

  onBeforeUnmount(stop);

  return {
    /** 지금 보여주는 장소. 재생 중이 아니면 undefined. */
    current: computed(() => (index.value >= 0 ? stops()[index.value] : undefined)),
    playing: computed(() => index.value >= 0),
    play,
    stop,
    toggle: () => (index.value >= 0 ? stop() : play()),
  };
}
