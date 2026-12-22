import { http } from "./http";
import type { NewCourse } from "./courses";
import type { SidoCode } from "@/constants/sido";

export interface AiCourseRequest {
  sidoCode: SidoCode;
  /** 1~7, 생략하면 1 */
  days?: number;
  /** 여행 조건 글. 500자 이하 */
  prompt: string;
}

/** items는 길의 items와 같은 형태라 길 만들기의 장소 목록에 그대로 채운다. */
export interface AiCourseResponse {
  comment: string;
  items: NewCourse["items"];
}

export async function recommendCourse(body: AiCourseRequest) {
  return (await http.post<AiCourseResponse>("/ai/course-recommendations", body)).data;
}
