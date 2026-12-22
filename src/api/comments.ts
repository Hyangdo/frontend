import type { Author, Page, PageQuery } from "./types";
import { http } from "./http";

/** 후기를 달 수 있는 대상. API 경로의 앞부분과 같다. 자유게시판 글에서는 댓글이라고 부른다. */
export type CommentTarget = "courses" | "place-posts" | "free-posts";

export interface Comment {
  commentId: number;
  content: string;
  author: Author;
  createdAt: string;
}

export async function listComments(
  target: CommentTarget,
  id: number,
  params: PageQuery = {},
  signal?: AbortSignal,
) {
  return (await http.get<Page<Comment>>(`/${target}/${id}/comments`, { params, signal })).data;
}
export async function createComment(target: CommentTarget, id: number, content: string) {
  const { data } = await http.post<{ commentId: number }>(`/${target}/${id}/comments`, { content });
  return data.commentId;
}
export async function deleteComment(commentId: number) {
  await http.delete("/comments/" + commentId);
}
