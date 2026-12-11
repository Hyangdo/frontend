import { http } from "./http";
import type { MemberDetail } from "./types";

export interface SignupRequest {
  loginId: string;
  password: string;
  nickname: string;
  regionCode?: string;
}

/** 바꿀 항목만 보낸다. newPassword를 보내면 currentPassword가 필수다. */
export interface UpdateMeRequest {
  nickname?: string;
  regionCode?: string;
  currentPassword?: string;
  newPassword?: string;
}

export async function checkLoginId(loginId: string) {
  const { data } = await http.get<{ available: boolean }>("/members/check-id", {
    params: { loginId },
  });
  return data.available;
}

export async function signup(body: SignupRequest) {
  const { data } = await http.post<{ memberId: number }>("/members", body);
  return data;
}

export async function getMe() {
  const { data } = await http.get<MemberDetail>("/members/me");
  return data;
}

export async function updateMe(body: UpdateMeRequest) {
  const { data } = await http.patch<MemberDetail>("/members/me", body);
  return data;
}

export async function withdraw(password: string) {
  await http.delete("/members/me", { data: { password } });
}
