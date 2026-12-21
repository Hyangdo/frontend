import type { Author, Category } from "./types";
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
