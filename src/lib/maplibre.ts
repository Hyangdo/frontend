// MapLibre GL JS를 필요할 때 한 번만 불러온다. 용량이 커서 첫 화면 묶음에 넣지 않는다.
let loading: Promise<typeof import("maplibre-gl")> | undefined;

export function loadMapLibre() {
  loading ??= Promise.all([
    import("maplibre-gl"),
    import("maplibre-gl/dist/maplibre-gl-worker.mjs?url"),
    import("maplibre-gl/dist/maplibre-gl.css"),
  ]).then(([lib, worker]) => {
    // 번들러가 워커 파일 위치를 바꾸므로 주소를 직접 알려준다.
    lib.setWorkerUrl(worker.default);
    return lib;
  });
  // 실패하면 다음에 다시 시도할 수 있게 비운다.
  loading.catch(() => {
    loading = undefined;
  });
  return loading;
}
