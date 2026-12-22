// 대한민국 전체를 덮는 낮은 확대 단계의 타일을 한 번 받아 브라우저 캐시에 넣어 둔다.
// 어느 지역 사이를 날아가든 멀리서 본 화면과 먼 수평선은 이 타일로 그리므로, 날아가는 동안 빈칸이 줄어든다.
// 타일 서버가 오래 캐시하라고 알려 주므로(지도 타일 10년, 고도 타일은 오래전에 바뀐 파일) 다음 방문부터는 다시 받지 않는다.

/**
 * 대한민국(제주, 울릉도, 독도 포함)과 둘레 바다(서해·남해·동해, 대마도 언저리)를 덮는 경위도 범위.
 * 지도는 땅 색 바탕에 물을 덧그리므로 타일이 빈 칸은 바다에서만 땅 색 네모로 드러난다. 그래서 바다를 넉넉히 잡는다.
 */
const KOREA = { west: 121.5, east: 133.5, south: 31, north: 40 };
/** 멀리서 볼 때 쓰는 확대 단계 */
const OVERVIEW = { min: 5, max: 8 };

/** 경위도 범위를 덮는 z단계 타일 번호들 */
export function tilesInBounds(bounds: typeof KOREA, z: number) {
  const n = 2 ** z;
  const x = (lng: number) => Math.floor(((lng + 180) / 360) * n);
  const y = (lat: number) => {
    const sin = Math.sin((lat * Math.PI) / 180);
    return Math.floor((0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * n);
  };
  const tiles: { z: number; x: number; y: number }[] = [];
  for (let ty = y(bounds.north); ty <= y(bounds.south); ty++)
    for (let tx = x(bounds.west); tx <= x(bounds.east); tx++) tiles.push({ z, x: tx, y: ty });
  return tiles;
}

/** 대한민국 전체의 낮은 확대 단계 타일. 소스가 없는 단계(minzoom 아래, maxzoom 위)는 뺀다. */
export function koreaOverviewTiles(minzoom = 0, maxzoom = 22) {
  const tiles: { z: number; x: number; y: number }[] = [];
  for (let z = Math.max(OVERVIEW.min, minzoom); z <= Math.min(OVERVIEW.max, maxzoom); z++)
    tiles.push(...tilesInBounds(KOREA, z));
  return tiles;
}

/** 주소 틀({z}/{x}/{y})마다 대한민국 전체의 낮은 확대 단계 타일을 네 장씩 나눠 받는다. 데이터 절약 모드면 받지 않는다. */
export async function prefetchKoreaOverview(
  sources: { template: string; minzoom: number; maxzoom: number }[],
  signal: AbortSignal,
) {
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)
    return;
  const queue = sources.flatMap(({ template, minzoom, maxzoom }) =>
    koreaOverviewTiles(minzoom, maxzoom).map(({ z, x, y }) =>
      template.replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y)),
    ),
  );
  const worker = async () => {
    for (let url = queue.shift(); url && !signal.aborted; url = queue.shift())
      // 지금 보는 지도가 받는 타일보다 뒤로 미룬다.
      await fetch(url, { signal, cache: "force-cache", priority: "low" }).catch(() => {});
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
}
