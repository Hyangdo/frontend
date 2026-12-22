import type { Author, Category, Page, PageQuery } from "./types";
import { http } from "./http";
import type { SidoCode } from "@/constants/sido";

/** 등록·수정 요청. 모두 필수다. */
export interface PlacePostInput {
  sidoCode: SidoCode;
  category: Category;
  title: string;
  content: string;
  placeName: string;
  lat: number;
  lng: number;
}

export interface PlacePostDetail extends PlacePostInput {
  postId: number;
  author: Author;
  viewCount: number;
  likeCount: number;
  score: number;
  liked: boolean;
  createdAt: string;
  updatedAt: string;
  /** 대표 사진. 서버가 저장할 때 한국관광공사 TourAPI에서 찾으며, 못 찾은 글에는 없다. */
  imageUrl?: string;
}

/** 목록 항목. 본문 대신 앞 60자 summary를 준다. */
export interface PlacePostSummary extends Omit<PlacePostInput, "content"> {
  postId: number;
  summary: string;
  author: Author;
  viewCount: number;
  likeCount: number;
  score: number;
  createdAt: string;
  imageUrl?: string;
}
export interface PlacePostQuery extends PageQuery {
  /** 시·도 하나 또는 쉼표로 이은 여러 개(권역) */
  sidoCode?: string;
  category?: Category;
  keyword?: string;
  sort?: "latest" | "score";
  mine?: boolean;
  /** true면 내가 좋아요한 글만 */
  liked?: boolean;
}

export async function listPlacePosts(params: PlacePostQuery = {}, signal?: AbortSignal) {
  return (await http.get<Page<PlacePostSummary>>("/place-posts", { params, signal })).data;
}
export async function createPlacePost(body: PlacePostInput) {
  const { data } = await http.post<{ postId: number }>("/place-posts", body);
  return data.postId;
}
export async function getPlacePost(id: number, signal?: AbortSignal) {
  return (await http.get<PlacePostDetail>("/place-posts/" + id, { signal })).data;
}
export async function updatePlacePost(id: number, body: PlacePostInput) {
  return (await http.put<PlacePostDetail>("/place-posts/" + id, body)).data;
}
export async function deletePlacePost(id: number) {
  await http.delete("/place-posts/" + id);
}
export async function setPlacePostLike(id: number, liked: boolean) {
  const { data } = await http.request<{ liked: boolean; likeCount: number }>({
    url: "/place-posts/" + id + "/like",
    method: liked ? "PUT" : "DELETE",
  });
  return data;
}
