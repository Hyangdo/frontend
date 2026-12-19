import { computed, ref, watch } from "vue";
import { defineStore } from "pinia";
import type { Category, CourseFile, CourseItem } from "@/api/types";
import { readJson, writeJson } from "@/lib/storage";

export const MAX_COURSE_ITEMS = 30;

/** 편집 중인 길이 어디서 왔는지. 게시글에서 연 길은 사본이라 원 게시글과 이어지지 않는다. */
export type CourseDraftSource =
  | { type: "new" }
  | { type: "coursePost"; coursePostId: number }
  | { type: "myCourse"; savedCourseId: number }
  | { type: "ai" };

export interface DraftPlace {
  name: string;
  category: Category;
  lat: number;
  lng: number;
}

function validPlace(place: DraftPlace) {
  return (
    typeof place.name === "string" &&
    place.name.trim().length > 0 &&
    place.name.trim().length <= 50 &&
    ["ATTRACTION", "FOOD", "SPECIALTY"].includes(place.category) &&
    Number.isFinite(place.lat) &&
    place.lat >= 33 &&
    place.lat <= 39 &&
    Number.isFinite(place.lng) &&
    place.lng >= 124 &&
    place.lng <= 132
  );
}

interface Snapshot {
  courseName: string;
  regionCode: string | null;
  travelDate: string | null;
  places: DraftPlace[];
  source: CourseDraftSource;
}

// 탭을 닫기 전까지 유지한다. 로그인하러 다녀오거나 새로 고쳐도 편집 중이던 길이 남는다.
const STORAGE_KEY = "hyangdo.courseDraft";

export const useCourseDraftStore = defineStore("courseDraft", () => {
  const saved = readJson<Snapshot>(sessionStorage, STORAGE_KEY);

  const courseName = ref(saved?.courseName ?? "");
  const regionCode = ref<string | null>(saved?.regionCode ?? null);
  const travelDate = ref<string | null>(saved?.travelDate ?? null);
  const places = ref<DraftPlace[]>(saved?.places ?? []);
  const source = ref<CourseDraftSource>(saved?.source ?? { type: "new" });

  const isFull = computed(() => places.value.length >= MAX_COURSE_ITEMS);

  /** 방문 순서(order)는 목록의 위치로 정한다. 1부터 빠짐없이 이어진다. */
  const items = computed<CourseItem[]>(() =>
    places.value.map(({ name, category, lat, lng }, index) => ({
      order: index + 1,
      name: name.trim(),
      category,
      lat,
      lng,
    })),
  );

  /** 길 끝에 장소를 담는다. 30곳이 차 있으면 담지 않고 false를 돌려준다. */
  function addPlace(place: DraftPlace): boolean {
    if (isFull.value || !validPlace(place)) return false;
    // 검색 응답의 ID, 주소 등은 편집 사본에 포함하지 않는다.
    const { name, category, lat, lng } = place;
    places.value.push({ name: name.trim(), category, lat, lng });
    return true;
  }

  function removePlace(index: number) {
    if (Number.isInteger(index) && index >= 0) places.value.splice(index, 1);
  }

  function movePlace(from: number, to: number) {
    const list = places.value;
    if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return;
    const [moved] = list.splice(from, 1);
    if (moved) list.splice(to, 0, moved);
  }

  function reset() {
    courseName.value = "";
    regionCode.value = null;
    travelDate.value = null;
    places.value = [];
    source.value = { type: "new" };
  }

  /** 길 파일 양식의 길(게시글, 내 길, AI 추천)을 편집 상태로 연다. */
  function load(
    course: Pick<CourseFile, "courseName" | "regionCode" | "items">,
    from: CourseDraftSource,
    date: string | null = null,
  ) {
    courseName.value = course.courseName;
    regionCode.value = course.regionCode;
    travelDate.value = date;
    places.value = [...course.items]
      .sort((a, b) => a.order - b.order)
      .slice(0, MAX_COURSE_ITEMS)
      .map(({ name, category, lat, lng }) => ({ name, category, lat, lng }));
    source.value = from;
  }

  /** 다운로드와 게시판 첨부에 쓰는 길 파일. 길 이름이나 지역이 없으면 null. */
  function toCourseFile(): CourseFile | null {
    const name = courseName.value.trim();
    if (
      !name ||
      name.length > 50 ||
      !regionCode.value ||
      !/^[0-9]{5}$/.test(regionCode.value) ||
      !places.value.length ||
      places.value.length > MAX_COURSE_ITEMS ||
      !places.value.every(validPlace)
    )
      return null;
    return {
      format: "hyangdo-course",
      version: 1,
      courseName: name,
      regionCode: regionCode.value,
      items: items.value,
    };
  }

  watch(
    [courseName, regionCode, travelDate, places, source],
    () => {
      const snapshot: Snapshot = {
        courseName: courseName.value,
        regionCode: regionCode.value,
        travelDate: travelDate.value,
        places: places.value,
        source: source.value,
      };
      writeJson(sessionStorage, STORAGE_KEY, snapshot);
    },
    { deep: true },
  );

  return {
    courseName,
    regionCode,
    travelDate,
    places,
    source,
    isFull,
    items,
    addPlace,
    removePlace,
    movePlace,
    reset,
    load,
    toCourseFile,
  };
});
