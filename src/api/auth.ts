import { http } from "./http";
import type { Member } from "./types";

export interface LoginRequest {
  loginId: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  member: Member;
}

export async function login(body: LoginRequest) {
  const { data } = await http.post<LoginResponse>("/auth/login", body);
  return data;
}

export async function logout() {
  await http.post("/auth/logout");
}
