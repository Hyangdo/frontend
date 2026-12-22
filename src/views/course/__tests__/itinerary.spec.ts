import { it, expect } from "vite-plus/test";
import { useItinerary } from "../useItinerary";

const point = { lat: 36.1284, lng: 128.3308 };
it("순서 변경과 삭제 뒤 지도와 요청의 일차별 번호가 일치한다", () => {
  const draft = useItinerary();
  draft.addPlace(point, "구미역");
  draft.addPlace({ ...point, lat: 36.1 }, "금오산");
  draft.movePlace(0, 1, 0);
  draft.addDay();
  draft.addPlace(point, "시장");
  expect(draft.items().map((p) => p.placeName)).toEqual(["금오산", "구미역", "시장"]);
  expect(draft.stops.value.map((p) => p.visitOrder)).toEqual([1, 2, 1]);
  draft.removePlace(0, 0);
  expect(draft.stops.value.map((p) => [p.dayNo, p.visitOrder])).toEqual([
    [1, 1],
    [2, 1],
  ]);
  expect(draft.items()[0]).not.toHaveProperty("key");
});
it("7일과 일정 전체 30곳을 넘지 않고 빈 마지막 일차만 제거한다", () => {
  const draft = useItinerary();
  draft.addPlace(point, "처음");
  for (let i = 0; i < 8; i++) draft.addDay();
  expect(draft.days.value).toHaveLength(7);
  draft.removeDay();
  expect(draft.active.value).toBe(5);
  for (let i = 0; i < 29; i++) expect(draft.addPlace(point, "장소")).toBe(true);
  expect(draft.addPlace(point, "초과")).toBe(false);
  draft.removeDay();
  expect(draft.days.value).toHaveLength(6);
  expect(draft.items()).toHaveLength(30);
});
it("이름과 좌표를 검증하고 선택 입력의 빈 값은 null로 보낸다", () => {
  const draft = useItinerary();
  expect(draft.addPlace(point, " ")).toBe(false);
  expect(draft.addPlace({ ...point, lng: 133 }, "범위 밖")).toBe(false);
  draft.addPlace(point, " 역 ");
  expect(draft.items()[0]).toMatchObject({
    placeName: "역",
    visitTime: null,
    stayMinutes: null,
    memo: null,
  });
});
it("장소를 다른 일차 끝으로 옮긴다", () => {
  const draft = useItinerary();
  draft.addPlace(point, "하나");
  draft.addPlace(point, "둘");
  draft.addDay();
  draft.addPlace(point, "셋");

  draft.movePlaceToDay(0, 0, 1);
  expect(draft.items().map((p) => [p.dayNo, p.visitOrder, p.placeName])).toEqual([
    [1, 1, "둘"],
    [2, 1, "셋"],
    [2, 2, "하나"],
  ]);
  // 같은 일차나 없는 일차로는 옮기지 않는다.
  draft.movePlaceToDay(1, 0, 1);
  draft.movePlaceToDay(1, 0, 5);
  expect(draft.items()).toHaveLength(3);
  expect(draft.days.value[1]!.map((p) => p.placeName)).toEqual(["셋", "하나"]);
});
