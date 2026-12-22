import type { Author, Page, PageQuery } from "./types";
import { http } from "./http";
import type { SidoCode } from "@/constants/sido";
import type { Point } from "@/lib/kakaoMaps";

export interface CoursePlace extends Point {
  placeName: string;
  visitTime: string | null;
  stayMinutes: number | null;
  memo: string | null;
  /** 대표 사진. 응답에만 있다. 좌표가 같은 장소 추천 글에 사진이 있을 때만 온다. */
  imageUrl?: string;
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

export interface CourseSummary extends NewCourse {
  courseId: number;
  author: Author;
  likeCount: number;
  viewCount: number;
  score: number;
  createdAt: string;
  updatedAt: string;
}
export interface CourseDetail extends CourseSummary {
  liked: boolean;
}
export interface CourseQuery extends PageQuery {
  /** 시·도 하나 또는 쉼표로 이은 여러 개(권역) */
  sidoCode?: string;
  keyword?: string;
  sort?: "latest" | "score";
  mine?: boolean;
  /** true면 내가 좋아요한 길만 */
  liked?: boolean;
  /** 그 장소 추천 글의 장소가 든 길만 */
  placePostId?: number;
}

export async function listCourses(params: CourseQuery = {}, signal?: AbortSignal) {
  return (await http.get<Page<CourseSummary>>("/courses", { params, signal })).data;
}
export async function getCourse(id: number, signal?: AbortSignal) {
  return (await http.get<CourseDetail>("/courses/" + id, { signal })).data;
}
export async function updateCourse(id: number, body: NewCourse) {
  return (await http.put<CourseDetail>("/courses/" + id, body)).data;
}
export async function deleteCourse(id: number) {
  await http.delete("/courses/" + id);
}
export async function setCourseLike(id: number, liked: boolean) {
  const { data } = await http.request<{ liked: boolean; likeCount: number }>({
    url: "/courses/" + id + "/like",
    method: liked ? "PUT" : "DELETE",
  });
  return data;
}
