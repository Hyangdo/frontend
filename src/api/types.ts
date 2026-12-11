// REST API 명세(specs/07_REST_API_명세.md)의 공통 타입

export type Category = "ATTRACTION" | "FOOD" | "SPECIALTY";

export const CATEGORY_LABELS: Record<Category, string> = {
  ATTRACTION: "여행지",
  FOOD: "맛집",
  SPECIALTY: "특산물",
};

/** 목록 응답. page는 1부터 시작한다. */
export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  totalCount: number;
}

export interface PageQuery {
  page?: number;
  size?: number;
}

export interface FieldError {
  field: string;
  reason: string;
}

export interface ApiError {
  code: string;
  message: string;
  fieldErrors?: FieldError[];
}

export interface Author {
  memberId: number;
  nickname: string;
}

export type Role = "USER" | "ADMIN";

/** 로그인 응답에 담기는 회원 정보 */
export interface Member {
  memberId: number;
  loginId: string;
  nickname: string;
  regionCode: string | null;
  role: Role;
}

/** GET /members/me */
export interface MemberDetail extends Member {
  sidoName: string | null;
  sigunguName: string | null;
  createdAt: string;
}

export interface Sido {
  sidoCode: string;
  sidoName: string;
}

export interface Sigungu {
  regionCode: string;
  sigunguName: string;
  centerLat: number;
  centerLng: number;
}

/** 화면에 표시할 지역. regionCode는 법정동 코드 앞 5자리다. */
export interface Region {
  regionCode: string;
  sidoName: string;
  sigunguName: string;
}

export interface CourseItem {
  order: number;
  name: string;
  category: Category;
  lat: number;
  lng: number;
}

/** 길 파일 양식. 다운로드, 게시판 첨부, AI 추천 결과가 같이 쓴다. */
export interface CourseFile {
  format: "hyangdo-course";
  version: 1;
  courseName: string;
  regionCode: string;
  items: CourseItem[];
}
