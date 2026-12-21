import type { Page, PageQuery } from "./types";
import { http } from "./http";

/** 게시·수정 요청. 모두 필수다. */
export interface NoticeInput {
  title: string;
  content: string;
}

export interface NoticeSummary {
  noticeId: number;
  title: string;
  createdAt: string;
}

export interface NoticeDetail extends NoticeSummary, NoticeInput {
  updatedAt: string;
}

export async function listNotices(params: PageQuery = {}, signal?: AbortSignal) {
  return (await http.get<Page<NoticeSummary>>("/notices", { params, signal })).data;
}
export async function createNotice(body: NoticeInput) {
  const { data } = await http.post<{ noticeId: number }>("/notices", body);
  return data.noticeId;
}
export async function getNotice(id: number, signal?: AbortSignal) {
  return (await http.get<NoticeDetail>("/notices/" + id, { signal })).data;
}
export async function updateNotice(id: number, body: NoticeInput) {
  return (await http.put<NoticeDetail>("/notices/" + id, body)).data;
}
export async function deleteNotice(id: number) {
  await http.delete("/notices/" + id);
}
