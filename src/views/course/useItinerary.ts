import { computed, ref } from "vue";
import type { CoursePlace, NewCourse } from "@/api/courses";
import type { Point } from "@/lib/kakaoMaps";

export const MAX_DAYS = 7;
export const MAX_PLACES = 30;
export function domestic({ lat, lng }: Point) {
  return lat >= 33 && lat <= 39 && lng >= 124 && lng <= 132;
}

export function useItinerary() {
  let sequence = 0;
  const days = ref<(CoursePlace & { key: number })[][]>([[]]);
  const active = ref(0);
  const stops = computed(() =>
    days.value.flatMap((day, d) =>
      day.map(({ lat, lng }, i) => ({ lat, lng, dayNo: d + 1, visitOrder: i + 1 })),
    ),
  );
  const full = computed(() => stops.value.length >= MAX_PLACES);
  function load(items: NewCourse["items"]) {
    const next: typeof days.value = Array.from(
      { length: Math.max(1, ...items.map((p) => p.dayNo)) },
      () => [],
    );
    for (const { dayNo, visitOrder: _order, ...place } of [...items].sort(
      (a, b) => a.visitOrder - b.visitOrder,
    )) {
      next[dayNo - 1]!.push({ ...place, key: ++sequence });
    }
    days.value = next;
    active.value = Math.max(
      0,
      next.findIndex((day) => day.length > 0),
    );
  }
  function addDay() {
    if (days.value.length >= MAX_DAYS) return;
    active.value = days.value.push([]) - 1;
  }
  function removeDay() {
    if (days.value.length <= 1 || days.value[days.value.length - 1]?.length) return;
    days.value.pop();
    active.value = Math.min(active.value, days.value.length - 1);
  }
  function addPlace(point: Point, name: string) {
    const day = days.value[active.value];
    if (!day || full.value || !domestic(point) || !name.trim() || name.trim().length > 50)
      return false;
    day.push({
      key: ++sequence,
      lat: point.lat,
      lng: point.lng,
      placeName: name.trim(),
      visitTime: null,
      stayMinutes: null,
      memo: null,
    });
    return true;
  }
  function movePlace(d: number, from: number, to: number) {
    const list = days.value[d];
    if (!list || from === to || from < 0 || to < 0 || from >= list.length || to >= list.length)
      return;
    const [moved] = list.splice(from, 1);
    if (moved) list.splice(to, 0, moved);
  }
  /** 장소를 다른 일차 끝으로 옮긴다. */
  function movePlaceToDay(from: number, index: number, to: number) {
    const source = days.value[from];
    const target = days.value[to];
    if (!source || !target || from === to || index < 0 || index >= source.length) return;
    const [moved] = source.splice(index, 1);
    if (moved) target.push(moved);
  }
  function removePlace(d: number, index: number) {
    if (index >= 0) days.value[d]?.splice(index, 1);
  }
  function items() {
    return days.value.flatMap((day, d) =>
      day.map((p, i) => ({
        dayNo: d + 1,
        visitOrder: i + 1,
        placeName: p.placeName.trim(),
        lat: p.lat,
        lng: p.lng,
        visitTime: p.visitTime || null,
        stayMinutes:
          p.stayMinutes == null || String(p.stayMinutes) === "" ? null : Number(p.stayMinutes),
        memo: p.memo?.trim() || null,
      })),
    );
  }
  return {
    load,
    days,
    active,
    stops,
    full,
    addDay,
    removeDay,
    addPlace,
    movePlace,
    movePlaceToDay,
    removePlace,
    items,
  };
}
