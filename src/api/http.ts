import axios from "axios";
import type { ApiError } from "./types";

/** 모든 API 경로 앞에 /api가 붙는다. 개발 서버에서는 vite.config.ts의 프록시가 백엔드로 넘긴다. */
export const http = axios.create({ baseURL: "/api" });

/** 서버가 보낸 오류 본문({ code, message, fieldErrors })을 꺼낸다. 서버 응답이 아니면 null. */
export function toApiError(error: unknown): ApiError | null {
  if (!axios.isAxiosError(error)) return null;
  const data: unknown = error.response?.data;
  if (typeof data === "object" && data !== null && "code" in data && "message" in data) {
    return data as ApiError;
  }
  return null;
}

/** 서버의 입력 오류를 { 입력칸: 이유 }로 바꾼다. 입력 오류가 없으면 null. */
export function fieldErrorMap(error: ApiError | null): Record<string, string> | null {
  if (!error?.fieldErrors?.length) return null;
  return Object.fromEntries(error.fieldErrors.map((f) => [f.field, f.reason]));
}
