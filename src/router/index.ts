import { createRouter, createWebHistory, type RouteLocationNormalized } from "vue-router";
import { useAuthStore } from "@/stores/auth";

declare module "vue-router" {
  interface RouteMeta {
    /** 브라우저 탭 제목 */
    title?: string;
    /** 회원 전용. 로그인하지 않았으면 /login?redirect=원래 경로 */
    requiresAuth?: boolean;
    /** 운영자 전용. 운영자가 아니면 홈 */
    requiresAdmin?: boolean;
    /** 방문자 전용. 로그인했으면 홈 */
    guestOnly?: boolean;
    /** 지도가 나오는 화면. 처음 들어오면 화면 데이터를 받는 동안 지도부터 만든다(main.ts) */
    map?: boolean;
  }
}

/** 어느 한쪽이 부모 화면 위에 뜨는 화면(자식 경로)인지 */
const overlay = (to: RouteLocationNormalized, from: RouteLocationNormalized) =>
  to.matched.length > 1 || from.matched.length > 1;

// 화면 ID와 경로는 specs/06_화면_설계서.md의 화면 목록을 따른다.
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  // 뒤로 가면 보던 위치로, 다른 화면이나 다른 쪽으로 가면 맨 위로 간다.
  // 같은 화면에서 탭이나 필터만 바꿀 때는 보던 위치를 유지한다.
  // 목록 위에 뜨는 팝업(공지 상세)을 열고 닫을 때도 보던 위치를 유지한다.
  scrollBehavior: (to, from, savedPosition) =>
    savedPosition ??
    ((to.path === from.path || (overlay(to, from) && to.matched[0] === from.matched[0])) &&
    to.query.page === from.query.page
      ? false
      : { top: 0 }),
  routes: [
    // SCR-01
    {
      path: "/",
      name: "home",
      component: () => import("@/views/HomeView.vue"),
      meta: { title: "홈", map: true },
    },
    // SCR-02
    {
      path: "/ranking",
      name: "ranking",
      component: () => import("@/views/RankingView.vue"),
      meta: { title: "랭킹" },
    },
    // SCR-03
    {
      path: "/course-maker",
      name: "course-maker",
      props: (route) => ({
        editId: route.query.courseId,
        placePostId: route.query.placePostId,
        copyFrom: route.query.copyFrom,
      }),
      component: () => import("@/views/course/CourseMakerView.vue"),
      meta: { title: "길 만들기", requiresAuth: true, map: true },
    },
    // SCR-04
    {
      path: "/board",
      name: "board",
      component: () => import("@/views/board/BoardView.vue"),
      meta: { title: "게시판" },
    },
    // SCR-05
    {
      path: "/courses/:id",
      name: "course-detail",
      component: () => import("@/views/course/CourseDetailView.vue"),
      meta: { title: "길 상세", map: true },
    },
    // SCR-06
    {
      path: "/place-posts/:id",
      name: "place-post-detail",
      component: () => import("@/views/place-post/PlacePostDetailView.vue"),
      meta: { title: "장소 추천 글 상세", map: true },
    },
    // SCR-07
    {
      path: "/place-posts/new",
      name: "place-post-new",
      component: () => import("@/views/place-post/PlacePostFormView.vue"),
      meta: { title: "장소 추천 글 작성·수정", requiresAuth: true, map: true },
    },
    // SCR-07
    {
      path: "/place-posts/:id/edit",
      name: "place-post-edit",
      component: () => import("@/views/place-post/PlacePostFormView.vue"),
      meta: { title: "장소 추천 글 작성·수정", requiresAuth: true, map: true },
    },
    // SCR-08
    {
      path: "/free-posts/:id",
      name: "free-post-detail",
      component: () => import("@/views/free/FreePostDetailView.vue"),
      meta: { title: "자유게시판 글 상세" },
    },
    // SCR-09
    {
      path: "/free-posts/new",
      name: "free-post-new",
      component: () => import("@/views/free/FreePostFormView.vue"),
      meta: { title: "자유게시판 글 작성·수정", requiresAuth: true },
    },
    // SCR-09
    {
      path: "/free-posts/:id/edit",
      name: "free-post-edit",
      component: () => import("@/views/free/FreePostFormView.vue"),
      meta: { title: "자유게시판 글 작성·수정", requiresAuth: true },
    },
    // SCR-10. 공지 상세(SCR-11)는 목록 위에 팝업으로 뜬다. 주소는 따로 있어 바로 열 수 있다.
    {
      path: "/notices",
      name: "notice-list",
      component: () => import("@/views/notice/NoticeListView.vue"),
      meta: { title: "공지 목록" },
      children: [
        {
          path: ":id",
          name: "notice-detail",
          component: () => import("@/views/notice/NoticeDetailView.vue"),
          meta: { title: "공지 상세" },
        },
      ],
    },
    // SCR-12
    {
      path: "/notices/new",
      name: "notice-new",
      component: () => import("@/views/notice/NoticeFormView.vue"),
      meta: { title: "공지 작성·수정", requiresAuth: true, requiresAdmin: true },
    },
    // SCR-12
    {
      path: "/notices/:id/edit",
      name: "notice-edit",
      component: () => import("@/views/notice/NoticeFormView.vue"),
      meta: { title: "공지 작성·수정", requiresAuth: true, requiresAdmin: true },
    },
    // SCR-13
    {
      path: "/my",
      name: "mypage",
      component: () => import("@/views/mypage/MySpaceView.vue"),
      meta: { title: "나의 공간", requiresAuth: true },
    },
    // SCR-14
    {
      path: "/my/info",
      name: "my-info",
      component: () => import("@/views/mypage/MyInfoView.vue"),
      meta: { title: "내 정보", requiresAuth: true },
    },
    // SCR-15
    {
      path: "/signup",
      name: "signup",
      component: () => import("@/views/auth/SignupView.vue"),
      meta: { title: "회원가입", guestOnly: true },
    },
    // SCR-16
    {
      path: "/login",
      name: "login",
      component: () => import("@/views/auth/LoginView.vue"),
      meta: { title: "로그인", guestOnly: true },
    },
    // SCR-17
    {
      path: "/:pathMatch(.*)*",
      name: "not-found",
      component: () => import("@/views/NotFoundView.vue"),
      meta: { title: "찾을 수 없는 페이지" },
    },
  ],
});

router.beforeEach((to) => {
  const auth = useAuthStore();
  if (to.meta.requiresAuth && !auth.isLoggedIn) {
    return { name: "login", query: { redirect: to.fullPath } };
  }
  if (to.meta.requiresAdmin && !auth.isAdmin) {
    return { name: "home" };
  }
  if (to.meta.guestOnly && auth.isLoggedIn) {
    return { name: "home" };
  }
  return true;
});

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · 향도` : "향도";
});

export default router;
