// REST API 명세(specs/07_REST_API_명세.md)의 공통 타입

export type Category = "ATTRACTION" | "FOOD" | "SPECIALTY";

export const CATEGORY_LABELS: Record<Category, string> = {
  ATTRACTION: "명소",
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
  role: Role;
}

/** GET /members/me */
export interface MemberDetail extends Member {
  createdAt: string;
}
