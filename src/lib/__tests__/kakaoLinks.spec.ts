import { expect, it } from "vite-plus/test";
import { kakaoRouteUrl } from "../kakaoLinks";

it("장소 이름과 좌표로 카카오맵 길찾기 주소를 만든다", () => {
  expect(kakaoRouteUrl("금오산", { lat: 36.0937, lng: 128.3066 })).toBe(
    `https://map.kakao.com/link/to/${encodeURIComponent("금오산")},36.0937,128.3066`,
  );
  expect(kakaoRouteUrl("시장, 2호점", { lat: 36, lng: 128 })).toContain(
    encodeURIComponent("시장  2호점") + ",36,128",
  );
});
