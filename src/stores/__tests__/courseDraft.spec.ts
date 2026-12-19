import { beforeEach, describe, expect, it } from "vite-plus/test";
import { createPinia, setActivePinia } from "pinia";
import { MAX_COURSE_ITEMS, useCourseDraftStore } from "../courseDraft";

const place = (name: string) => ({ name, category: "ATTRACTION" as const, lat: 36.1, lng: 128.3 });

describe("courseDraft", () => {
  beforeEach(() => {
    sessionStorage.clear();
    setActivePinia(createPinia());
  });

  it("방문 순서는 1부터 목록 순서대로 붙는다", () => {
    const draft = useCourseDraftStore();
    draft.addPlace(place("구미역"));
    draft.addPlace(place("금오산"));
    draft.addPlace(place("중앙시장"));
    draft.movePlace(2, 0);
    draft.removePlace(1);

    expect(draft.items.map((i) => [i.order, i.name])).toEqual([
      [1, "중앙시장"],
      [2, "금오산"],
    ]);
  });

  it("장소는 30곳까지만 담는다", () => {
    const draft = useCourseDraftStore();
    for (let i = 0; i < MAX_COURSE_ITEMS; i++) {
      expect(draft.addPlace(place(`장소 ${i}`))).toBe(true);
    }
    expect(draft.addPlace(place("넘침"))).toBe(false);
    expect(draft.places).toHaveLength(MAX_COURSE_ITEMS);
  });

  it("길 이름과 지역이 있어야 길 파일을 만든다", () => {
    const draft = useCourseDraftStore();
    draft.addPlace(place("구미역"));
    expect(draft.toCourseFile()).toBeNull();

    draft.courseName = "구미 당일치기";
    draft.regionCode = "47190";
    expect(draft.toCourseFile()).toEqual({
      format: "hyangdo-course",
      version: 1,
      courseName: "구미 당일치기",
      regionCode: "47190",
      items: [{ order: 1, name: "구미역", category: "ATTRACTION", lat: 36.1, lng: 128.3 }],
    });
  });

  it("검색 응답에서 길 파일에 필요한 필드만 내보낸다", () => {
    const draft = useCourseDraftStore();
    const result = { ...place(" 금오산 "), placeId: 42, order: 99 };
    draft.addPlace(result);
    draft.courseName = "구미";
    draft.regionCode = "47190";
    expect(draft.toCourseFile()?.items).toEqual([{ ...place("금오산"), order: 1 }]);
    draft.places[0]!.lat = NaN;
    expect(draft.toCourseFile()).toBeNull();
  });
  it("범위 밖 좌표와 잘못된 길 이름·지역을 거부한다", () => {
    const draft = useCourseDraftStore();
    expect(draft.addPlace({ ...place("장소"), lng: 135 })).toBe(false);
    expect(draft.addPlace(place(" "))).toBe(false);
    draft.addPlace(place("구미역"));
    draft.courseName = "가".repeat(51);
    draft.regionCode = "47190";
    expect(draft.toCourseFile()).toBeNull();
    draft.courseName = "구미";
    draft.regionCode = "123";
    expect(draft.toCourseFile()).toBeNull();
  });
  it("길 파일을 열면 order 순서로 담고 출처를 기록한다", () => {
    const draft = useCourseDraftStore();
    draft.load(
      {
        courseName: "금오산 단풍길",
        regionCode: "47190",
        items: [
          { order: 2, ...place("금오산") },
          { order: 1, ...place("구미역") },
        ],
      },
      { type: "coursePost", coursePostId: 7 },
    );

    expect(draft.places.map((p) => p.name)).toEqual(["구미역", "금오산"]);
    expect(draft.source).toEqual({ type: "coursePost", coursePostId: 7 });
  });
});
