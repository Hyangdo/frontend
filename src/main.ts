import "./assets/main.css";

import { createApp } from "vue";
import { createPinia } from "pinia";

import App from "./App.vue";
import router from "./router";
import { setupInterceptors } from "./api/interceptors";
import { loadMapLibre } from "./lib/maplibre";
import { loadMapStyle } from "./lib/mapStyle";
import { borrowMap } from "./lib/sharedMap";

// 지도가 나오는 화면으로 처음 들어왔으면, 화면 코드와 데이터를 받는 동안 지도부터 만들기 시작한다(앱 전체에서 하나를 돌려 쓴다).
// 화면 코드를 기다리지 않도록 주소만 보고 가른다. 다른 화면이면 지도 라이브러리와 스타일만 첫 화면을 그린 뒤
// 한가할 때 받아 둔다. 실패는 지도가 알린다.
if (router.resolve(location.pathname + location.search).meta.map) borrowMap().catch(() => {});
else
  (window.requestIdleCallback ?? setTimeout)(() => {
    loadMapLibre().catch(() => {});
    loadMapStyle().catch(() => {});
  });

const app = createApp(App);

app.use(createPinia());
app.use(router);
setupInterceptors(router);

app.mount("#app");
