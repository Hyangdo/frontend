import type { CourseSummary } from "@/api/courses";

/** 길의 대표 사진. 사진이 있는 첫 장소의 것을 쓴다. */
export const coverOf = (course: Pick<CourseSummary, "items">) =>
  course.items.find((item) => item.imageUrl)?.imageUrl;

/**
 * 작게 쓰는 자리(지도 핀 등)에 맞는 사진 주소. 한국관광공사 사진은 같은 사진의 작은 판(300×200, 약 10KB)이 있어
 * 원본(약 940×630, 100KB 안팎) 대신 그것을 쓴다. 다른 사진은 그대로 둔다. 작은 판이 없으면 부르는 쪽이 원본으로 바꾼다.
 */
export const thumbOf = (url: string) =>
  /^https:\/\/tong\.visitkorea\.or\.kr\/.*_image2_/.test(url)
    ? url.replace("_image2_", "_image3_")
    : url;
