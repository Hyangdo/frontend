import { afterEach, expect, it, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { useRoutePlayer } from "../useRoutePlayer";

afterEach(() => {
  vi.useRealTimers();
});

function run(stops: string[]) {
  let player!: ReturnType<typeof useRoutePlayer<string>>;
  const wrapper = mount(
    defineComponent({
      setup() {
        player = useRoutePlayer(() => stops, 1000);
        return () => h("div");
      },
    }),
  );
  return { player, wrapper };
}

it("첫 장소부터 차례로 넘기고 마지막 장소를 보여준 뒤 멈춘다", () => {
  vi.useFakeTimers();
  const { player } = run(["구미역", "금오산", "중앙시장"]);
  expect(player.playing.value).toBe(false);
  expect(player.current.value).toBeUndefined();

  player.play();
  expect(player.current.value).toBe("구미역");
  vi.advanceTimersByTime(1000);
  expect(player.current.value).toBe("금오산");
  vi.advanceTimersByTime(1000);
  expect(player.current.value).toBe("중앙시장");
  vi.advanceTimersByTime(1000);
  expect(player.playing.value).toBe(false);
  expect(player.current.value).toBeUndefined();
});

it("도중에 멈출 수 있고, 화면을 떠나면 멈춘다. 장소가 없으면 시작하지 않는다", () => {
  vi.useFakeTimers();
  const { player, wrapper } = run(["구미역", "금오산"]);
  player.toggle();
  expect(player.playing.value).toBe(true);
  player.toggle();
  expect(player.playing.value).toBe(false);
  vi.advanceTimersByTime(5000);
  expect(player.current.value).toBeUndefined();

  player.play();
  wrapper.unmount();
  expect(player.playing.value).toBe(false);

  const empty = run([]).player;
  empty.play();
  expect(empty.playing.value).toBe(false);
});
