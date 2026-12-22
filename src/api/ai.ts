import { http } from "./http";
import type { NewCourse } from "./courses";
import type { SidoCode } from "@/constants/sido";

export interface AiCourseRequest {
  sidoCode: SidoCode;
  /** 1~7, 생략하면 1 */
  days?: number;
  /** 여행 조건 글. 500자 이하 */
  prompt: string;
  /** 다시 추천받을 때 보내는 지금 길의 장소. 있으면 AI가 그 길을 고친다. */
  previousItems?: { dayNo: number; placeName: string }[];
}

/** items는 길의 items와 같은 형태라 길 만들기의 장소 목록에 그대로 채운다. */
export interface AiCourseResponse {
  comment: string;
  /** AI가 제안한 길 제목. 없으면 null */
  title: string | null;
  /** AI가 제안한 해시태그. 길 등록 규칙에 맞는 것만 온다 */
  hashtags: string[];
  items: NewCourse["items"];
}

export async function recommendCourse(body: AiCourseRequest) {
  return (await http.post<AiCourseResponse>("/ai/course-recommendations", body)).data;
}
