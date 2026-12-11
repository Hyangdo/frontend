import axios from "axios";
import type { Router } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { http } from "./http";

/** 토큰 헤더를 붙이고, 토큰이 거절되면(401) 로그인 상태를 지운다. Pinia와 라우터를 만든 뒤 한 번 호출한다. */
export function setupInterceptors(router: Router) {
  http.interceptors.request.use((config) => {
    const auth = useAuthStore();
    if (auth.token) {
      config.headers.set("Authorization", `Bearer ${auth.token}`);
    }
    return config;
  });

  http.interceptors.response.use(undefined, async (error: unknown) => {
    const auth = useAuthStore();
    // 토큰 없이 받은 401(로그인 실패 등)은 호출한 화면이 처리한다.
    if (axios.isAxiosError(error) && error.response?.status === 401 && auth.token) {
      auth.clear();
      const route = router.currentRoute.value;
      if (route.meta.requiresAuth) {
        await router.replace({ name: "login", query: { redirect: route.fullPath } });
      }
    }
    throw error;
  });
}
