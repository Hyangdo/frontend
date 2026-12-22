import "./assets/main.css";

import { createApp } from "vue";
import { createPinia } from "pinia";

import App from "./App.vue";
import router from "./router";
import { setupInterceptors } from "./api/interceptors";
import { loadMapLibre } from "./lib/maplibre";
import { loadMapStyle } from "./lib/mapStyle";

const app = createApp(App);

app.use(createPinia());
app.use(router);
setupInterceptors(router);

app.mount("#app");

// 지도 라이브러리와 스타일은 용량이 커서, 첫 화면을 그린 뒤 한가할 때 미리 받아 둔다. 실패는 지도가 알린다.
(window.requestIdleCallback ?? setTimeout)(() => {
  loadMapLibre().catch(() => {});
  loadMapStyle().catch(() => {});
});
