import type { Author } from "./types";
import { http } from "./http";
import type { SidoCode } from "@/constants/sido";

/** 등록·수정 요청. 모두 필수다. */
export interface FreePostInput {
  sidoCode: SidoCode;
  title: string;
  content: string;
}

export interface FreePostDetail extends FreePostInput {
  freePostId: number;
  author: Author;
  createdAt: string;
  updatedAt: string;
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
