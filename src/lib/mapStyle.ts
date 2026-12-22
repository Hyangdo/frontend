import type { StyleSpecification } from "maplibre-gl";

// 지도 스타일. OpenFreeMap의 기본 스타일을 받아 사이트 색(tokens.css)과 지형을 입힌다.
// 지도를 만든 뒤에 색을 바꾸면 잠깐 원래 색이 비치므로, 지도에 넘기기 전에 고친다.
const STYLE = "https://tiles.openfreemap.org/styles/liberty";
// 키 없이 쓰는 공개 고도 타일(AWS Open Data의 Mapzen Terrain Tiles)
const DEM_TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";

/** #rrggbb 두 색을 섞는다. t가 클수록 b에 가깝다. */
function mix(a: string, b: string, t: number) {
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const blend = (i: number) => Math.round(channel(a, i) * (1 - t) + channel(b, i) * t);
  return `rgb(${blend(0)}, ${blend(1)}, ${blend(2)})`;
}

let base: Promise<StyleSpecification> | undefined;

/** 지금 테마(밝은/다크)의 색을 입힌 스타일을 돌려준다. 기본 스타일은 한 번만 받는다. */
export async function loadMapStyle(): Promise<StyleSpecification> {
  base ??= fetch(STYLE).then((response) => response.json() as Promise<StyleSpecification>);
  base.catch(() => {
    base = undefined;
  });
  const style = structuredClone(await base);

  const css = getComputedStyle(document.documentElement);
  const token = (name: string) => css.getPropertyValue(name).trim();
  const land = token("--color-bg");
  const surface = token("--color-surface");
  const line = token("--color-border");
  const strong = token("--color-border-strong");
  const water = mix(token("--color-info-bg"), token("--color-info"), 0.15);
  const mainRoad = mix(surface, token("--color-selected-border"), 0.3);

  // 레이어 이름으로 종류를 가려 색만 바꾼다.
  for (const layer of style.layers) {
    const { id } = layer;
    const paint = (layer.paint ??= {}) as Record<string, unknown>;
    if (layer.type === "raster") layer.layout = { ...layer.layout, visibility: "none" };
    else if (layer.type === "background") paint["background-color"] = land;
    else if (layer.type === "fill-extrusion") paint["fill-extrusion-color"] = line;
    else if (layer.type === "symbol") {
      paint["text-color"] = token(
        id.startsWith("water") ? "--color-info" : "--color-text-secondary",
      );
      paint["text-halo-color"] = surface;
      // 지명은 영문 병기 대신 현지 이름(한글)만 보여준다.
      if (JSON.stringify(layer.layout?.["text-field"] ?? "").includes("name:latin"))
        layer.layout = { ...layer.layout, "text-field": ["get", "name"] };
    } else if (layer.type === "fill") {
      if (id === "water") paint["fill-color"] = water;
      else if (/park|wood|grass|pitch|track|wetland/.test(id))
        paint["fill-color"] = token("--color-success-bg");
      else if (id === "building") paint["fill-color"] = line;
      else paint["fill-color"] = token("--color-bg-subtle");
      if (id === "park" || id === "building") paint["fill-outline-color"] = strong;
    } else if (layer.type === "line") {
      if (id.startsWith("waterway")) paint["line-color"] = water;
      else if (/rail|boundary/.test(id)) paint["line-color"] = strong;
      else if (/casing|park_outline/.test(id)) paint["line-color"] = line;
      else if (/motorway|trunk|primary|secondary|link/.test(id)) paint["line-color"] = mainRoad;
      else paint["line-color"] = surface;
    }
  }

  // 산과 계곡이 솟아 보이게 고도 자료를 얹는다. 음영은 지명 아래에 깐다.
  // 타일을 512px로 넓게 쓰면 같은 화면을 4분의 1 개수로 덮는다. 지형과 음영은 같은 자료를 함께 쓴다.
  style.sources = {
    ...style.sources,
    terrain: {
      type: "raster-dem",
      tiles: [DEM_TILES],
      tileSize: 512,
      encoding: "terrarium",
      maxzoom: 13,
    },
  };
  style.terrain = { source: "terrain", exaggeration: 1.5 };
  const labels = style.layers.findIndex((layer) => layer.type === "symbol");
  style.layers.splice(labels < 0 ? style.layers.length : labels, 0, {
    id: "hillshade",
    type: "hillshade",
    source: "terrain",
    paint: {
      // 가까이 보면 고도 자료가 뭉개져 얼룩처럼 보이므로 음영을 줄인다.
      "hillshade-exaggeration": ["interpolate", ["linear"], ["zoom"], 11, 0.35, 15, 0.08],
      "hillshade-shadow-color": token("--color-text-muted"),
      "hillshade-highlight-color": surface,
      "hillshade-accent-color": strong,
    },
  });
  return style;
}
