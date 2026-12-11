import { http } from "./http";
import type { Region, Sido, Sigungu } from "./types";

export async function getSidoList() {
  const { data } = await http.get<Sido[]>("/regions/sido");
  return data;
}

export async function getSigunguList(sidoCode: string) {
  const { data } = await http.get<Sigungu[]>("/regions", { params: { sidoCode } });
  return data;
}

/** 좌표를 시·군·구로 바꾼다. 국내가 아니거나 변환에 실패하면 404 REGION_NOT_FOUND. */
export async function resolveRegion(lat: number, lng: number) {
  const { data } = await http.get<Region>("/regions/resolve", { params: { lat, lng } });
  return data;
}
