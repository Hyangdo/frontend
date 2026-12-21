import { http } from "./http";
import type { SidoCode } from "@/constants/sido";
import type { Point } from "@/lib/kakaoMaps";

export interface CoursePlace extends Point {
  placeName: string;
  visitTime: string | null;
  stayMinutes: number | null;
  memo: string | null;
}
export interface NewCourse {
  title: string;
  sidoCode: SidoCode;
  visibility: "PUBLIC" | "PRIVATE";
  hashtags: string[];
  items: (CoursePlace & { dayNo: number; visitOrder: number })[];
}

export async function createCourse(course: NewCourse) {
  const { data } = await http.post<{ courseId: number }>("/courses", course);
  return data.courseId;
}
