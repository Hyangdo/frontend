// 테스트에서 같이 쓰는 준비 코드
import { AxiosError, AxiosHeaders } from "axios";
import type { Member } from "@/api/types";
import { useAuthStore } from "@/stores/auth";

/** 로그인한 상태로 만든다. 활성 Pinia가 있어야 한다. 기본은 1번 일반 회원이다. */
export function signIn(member: Partial<Member> = {}) {
  const auth = useAuthStore();
  auth.token = "token";
  auth.member = { memberId: 1, loginId: "tester", nickname: "여행자", role: "USER", ...member };
}

/** 서버가 오류 본문({ code, message })과 함께 응답한 것처럼 보이는 Axios 오류 */
export function apiError(status: number, code: string, message = "서버 메시지") {
  const headers = new AxiosHeaders();
  return new AxiosError("error", String(status), { headers }, null, {
    status,
    statusText: "",
    headers,
    config: { headers },
    data: { code, message },
  });
}
