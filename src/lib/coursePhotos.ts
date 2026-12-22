import type { CourseSummary } from "@/api/courses";

/** 길의 대표 사진. 사진이 있는 첫 장소의 것을 쓴다. */
export const coverOf = (course: Pick<CourseSummary, "items">) =>
  course.items.find((item) => item.imageUrl)?.imageUrl;
