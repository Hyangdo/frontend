import { ref } from "vue";
import { defineStore } from "pinia";
import * as regionsApi from "@/api/regions";
import type { Region, Sido, Sigungu } from "@/api/types";
import { useAuthStore } from "./auth";

/** 현재 지역을 정한 방식: 브라우저 위치, 회원의 활동 지역, 직접 선택 */
export type RegionSource = "location" | "member" | "manual";

function getPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("geolocation unavailable"));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
  });
}

export const useRegionStore = defineStore("region", () => {
  const current = ref<Region | null>(null);
  const source = ref<RegionSource | null>(null);
  /** 위치도 활동 지역도 쓸 수 없어 직접 골라야 하는 상태 */
  const needsSelection = ref(false);
  const sidoList = ref<Sido[]>([]);
  const sigunguBySido = ref<Record<string, Sigungu[]>>({});

  function set(region: Region, by: RegionSource) {
    current.value = region;
    source.value = by;
    needsSelection.value = false;
  }

  async function loadSido() {
    if (sidoList.value.length === 0) {
      sidoList.value = await regionsApi.getSidoList();
    }
    return sidoList.value;
  }

  async function loadSigungu(sidoCode: string) {
    const cached = sigunguBySido.value[sidoCode];
    if (cached) return cached;
    const list = await regionsApi.getSigunguList(sidoCode);
    sigunguBySido.value[sidoCode] = list;
    return list;
  }

  /** 지역 코드로 시·도와 시·군·구 이름을 찾는다. 앞 2자리가 시·도 코드다. */
  async function lookup(regionCode: string): Promise<Region | null> {
    const sidoCode = regionCode.slice(0, 2);
    const [sidos, sigungus] = await Promise.all([loadSido(), loadSigungu(sidoCode)]);
    const sido = sidos.find((s) => s.sidoCode === sidoCode);
    const sigungu = sigungus.find((s) => s.regionCode === regionCode);
    if (!sido || !sigungu) return null;
    return { regionCode, sidoName: sido.sidoName, sigunguName: sigungu.sigunguName };
  }

  async function selectManually(regionCode: string) {
    const region = await lookup(regionCode);
    if (region) set(region, "manual");
  }

  /** 지역 결정 순서: 위치 → 회원의 활동 지역 → 직접 선택. 이미 정해졌으면 아무것도 하지 않는다. */
  async function determine() {
    if (current.value) return;

    try {
      const { coords } = await getPosition();
      const region = await regionsApi.resolveRegion(coords.latitude, coords.longitude);
      // 기다리는 동안 사용자가 직접 골랐으면 그대로 둔다.
      if (!current.value) set(region, "location");
      return;
    } catch {
      // 권한 거절, 시간 초과, REGION_NOT_FOUND → 다음 단계로
    }
    if (current.value) return;

    const memberRegionCode = useAuthStore().member?.regionCode;
    if (memberRegionCode) {
      try {
        const region = await lookup(memberRegionCode);
        if (current.value) return;
        if (region) {
          set(region, "member");
          return;
        }
      } catch {
        // 지역 목록을 못 받았다 → 직접 선택으로
      }
    }

    if (!current.value) needsSelection.value = true;
  }

  return {
    current,
    source,
    needsSelection,
    sidoList,
    sigunguBySido,
    loadSido,
    loadSigungu,
    lookup,
    selectManually,
    determine,
  };
});
