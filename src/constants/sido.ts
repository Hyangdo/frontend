// 법정동 코드 앞 두 자리. '전체'는 쿼리에서 sido를 생략한다.
export const SIDO = {
  "11": "서울",
  "26": "부산",
  "27": "대구",
  "28": "인천",
  "29": "광주",
  "30": "대전",
  "31": "울산",
  "36": "세종",
  "41": "경기",
  "43": "충북",
  "44": "충남",
  "46": "전남",
  "47": "경북",
  "48": "경남",
  "50": "제주",
  "51": "강원",
  "52": "전북",
} as const;
export type SidoCode = keyof typeof SIDO;

// 시·도 변경 시 지도를 이동할 대표 지점
export const SIDO_CENTERS: Record<SidoCode, { lat: number; lng: number }> = {
  "11": { lat: 37.5665, lng: 126.978 },
  "26": { lat: 35.1796, lng: 129.0756 },
  "27": { lat: 35.8714, lng: 128.6014 },
  "28": { lat: 37.4563, lng: 126.7052 },
  "29": { lat: 35.1595, lng: 126.8526 },
  "30": { lat: 36.3504, lng: 127.3845 },
  "31": { lat: 35.5384, lng: 129.3114 },
  "36": { lat: 36.4801, lng: 127.289 },
  "41": { lat: 37.2636, lng: 127.0286 },
  "43": { lat: 36.6424, lng: 127.489 },
  "44": { lat: 36.6588, lng: 126.6728 },
  "46": { lat: 34.8161, lng: 126.4629 },
  "47": { lat: 36.1284, lng: 128.3308 },
  "48": { lat: 35.228, lng: 128.6811 },
  "50": { lat: 33.4996, lng: 126.5312 },
  "51": { lat: 37.8813, lng: 127.7298 },
  "52": { lat: 35.8242, lng: 127.148 },
};

/** 지역 탭에서 시·도를 묶어 보여주는 권역. 위에서 아래로 지리 순서다. */
export const REGIONS = [
  { key: "capital", label: "수도권", codes: ["11", "28", "41"] },
  { key: "gangwon", label: "강원", codes: ["51"] },
  { key: "chungcheong", label: "충청", codes: ["30", "36", "43", "44"] },
  { key: "jeolla", label: "전라", codes: ["29", "52", "46"] },
  { key: "gyeongsang", label: "경상", codes: ["26", "27", "31", "47", "48"] },
  { key: "jeju", label: "제주", codes: ["50"] },
] as const satisfies readonly { key: string; label: string; codes: readonly SidoCode[] }[];
export type Region = (typeof REGIONS)[number];

/** 선택 상자와 탭에 쓰는 지리 순서의 시·도. 코드 순서가 아니다. */
export const SIDO_ORDER: SidoCode[] = REGIONS.flatMap((region) => [...region.codes]);

/**
 * 주소의 region(권역)과 sido(시·도)에서 고른 지역을 읽는다.
 * sidoCode는 목록 API에 보낼 값이다. 시·도를 골랐으면 그 하나, 권역만 골랐으면 그 권역의 시·도를 쉼표로 잇는다.
 */
export function readArea(query: Record<string, unknown>): {
  region?: Region;
  sido?: SidoCode;
  sidoCode?: string;
} {
  const sido =
    typeof query.sido === "string" && query.sido in SIDO ? (query.sido as SidoCode) : undefined;
  if (sido) {
    const region = REGIONS.find((r) => (r.codes as readonly SidoCode[]).includes(sido));
    return { region, sido, sidoCode: sido };
  }
  const region = REGIONS.find((r) => r.key === query.region);
  return region ? { region, sidoCode: region.codes.join(",") } : {};
}
