import type { Author, Page, PageQuery } from "./types";
import { http } from "./http";
import type { SidoCode } from "@/constants/sido";

/** 등록·수정 요청. 모두 필수다. */
export interface FreePostInput {
  sidoCode: SidoCode;
  title: string;
  content: string;
}

export interface FreePostSummary {
  freePostId: number;
  sidoCode: SidoCode;
  title: string;
  author: Author;
  createdAt: string;
}
export interface FreePostDetail extends FreePostSummary {
  content: string;
  updatedAt: string;
}
/** 자유게시판은 최신순만 있다. */
export interface FreePostQuery extends PageQuery {
  /** 시·도 하나 또는 쉼표로 이은 여러 개(권역) */
  sidoCode?: string;
  keyword?: string;
  mine?: boolean;
}

export async function listFreePosts(params: FreePostQuery = {}, signal?: AbortSignal) {
  return (await http.get<Page<FreePostSummary>>("/free-posts", { params, signal })).data;
}

export async function createFreePost(body: FreePostInput) {
  const { data } = await http.post<{ freePostId: number }>("/free-posts", body);
  return data.freePostId;
}
export async function getFreePost(id: number, signal?: AbortSignal) {
  return (await http.get<FreePostDetail>("/free-posts/" + id, { signal })).data;
}
export async function updateFreePost(id: number, body: FreePostInput) {
  return (await http.put<FreePostDetail>("/free-posts/" + id, body)).data;
}
export async function deleteFreePost(id: number) {
  await http.delete("/free-posts/" + id);
}
