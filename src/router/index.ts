import { createRouter, createWebHistory } from "vue-router";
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
  }
}

// 화면 ID와 경로는 specs/06_화면_설계서.md의 화면 목록을 따른다.
// 수정 화면(SCR-05, 10, 15)의 작성자 확인은 글을 받아 온 뒤 각 화면에서 한다.
// SCR-23 캘린더(/mypage/calendar)는 도입이 정해지면 추가한다.
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior: (_to, _from, savedPosition) => savedPosition ?? { top: 0 },
  routes: [
    // SCR-01
    { path: "/", name: "home", component: () => import("@/views/HomeView.vue") },
    // SCR-02
    {
      path: "/regions/:regionCode",
      name: "region-ranking",
      component: () => import("@/views/region/RegionRankingView.vue"),
      meta: { title: "지역 순위" },
    },
    // SCR-04
    {
      path: "/brag-posts/new",
      name: "brag-post-new",
      component: () => import("@/views/brag/BragPostFormView.vue"),
      meta: { title: "자랑 글 쓰기", requiresAuth: true },
    },
    // SCR-03
    {
      path: "/brag-posts/:postId",
      name: "brag-post-detail",
      component: () => import("@/views/brag/BragPostDetailView.vue"),
      meta: { title: "자랑 글" },
    },
    // SCR-05
    {
      path: "/brag-posts/:postId/edit",
      name: "brag-post-edit",
      component: () => import("@/views/brag/BragPostFormView.vue"),
      meta: { title: "자랑 글 수정", requiresAuth: true },
    },
    // SCR-06
    {
      path: "/course-maker",
      name: "course-maker",
      component: () => import("@/views/course/CourseMakerView.vue"),
      meta: { title: "길 만들기" },
    },
    // SCR-07
    {
      path: "/course-posts",
      name: "course-post-list",
      component: () => import("@/views/course-post/CoursePostListView.vue"),
      meta: { title: "길 추천" },
    },
    // SCR-09
    {
      path: "/course-posts/new",
      name: "course-post-new",
      component: () => import("@/views/course-post/CoursePostFormView.vue"),
      meta: { title: "길 게시글 쓰기", requiresAuth: true },
    },
    // SCR-08
    {
      path: "/course-posts/:id",
      name: "course-post-detail",
      component: () => import("@/views/course-post/CoursePostDetailView.vue"),
      meta: { title: "길 게시글" },
    },
    // SCR-10
    {
      path: "/course-posts/:id/edit",
      name: "course-post-edit",
      component: () => import("@/views/course-post/CoursePostFormView.vue"),
      meta: { title: "길 게시글 수정", requiresAuth: true },
    },
    // SCR-11
    {
      path: "/ai-course",
      name: "ai-course",
      component: () => import("@/views/ai/AiCourseView.vue"),
      meta: { title: "AI 길 추천" },
    },
    // SCR-12
    {
      path: "/ai-course/maintenance",
      name: "ai-maintenance",
      component: () => import("@/views/ai/AiMaintenanceView.vue"),
      meta: { title: "AI 길 추천 점검 중" },
    },
    // SCR-13
    {
      path: "/free-posts",
      name: "free-post-list",
      component: () => import("@/views/free/FreePostListView.vue"),
      meta: { title: "자유게시판" },
    },
    // SCR-15
    {
      path: "/free-posts/new",
      name: "free-post-new",
      component: () => import("@/views/free/FreePostFormView.vue"),
      meta: { title: "자유게시판 글쓰기", requiresAuth: true },
    },
    // SCR-14
    {
      path: "/free-posts/:id",
      name: "free-post-detail",
      component: () => import("@/views/free/FreePostDetailView.vue"),
      meta: { title: "자유게시판" },
    },
    // SCR-15
    {
      path: "/free-posts/:id/edit",
      name: "free-post-edit",
      component: () => import("@/views/free/FreePostFormView.vue"),
      meta: { title: "자유게시판 글 수정", requiresAuth: true },
    },
    // SCR-16
    {
      path: "/notices",
      name: "notice-list",
      component: () => import("@/views/notice/NoticeListView.vue"),
      meta: { title: "공지" },
    },
    // SCR-17
    {
      path: "/notices/:id",
      name: "notice-detail",
      component: () => import("@/views/notice/NoticeDetailView.vue"),
      meta: { title: "공지" },
    },
    // SCR-18
    {
      path: "/admin/notices/new",
      name: "notice-new",
      component: () => import("@/views/notice/NoticeFormView.vue"),
      meta: { title: "공지 쓰기", requiresAuth: true, requiresAdmin: true },
    },
    {
      path: "/admin/notices/:id/edit",
      name: "notice-edit",
      component: () => import("@/views/notice/NoticeFormView.vue"),
      meta: { title: "공지 수정", requiresAuth: true, requiresAdmin: true },
    },
    // SCR-19
    {
      path: "/signup",
      name: "signup",
      component: () => import("@/views/auth/SignupView.vue"),
      meta: { title: "회원가입", guestOnly: true },
    },
    // SCR-20
    {
      path: "/login",
      name: "login",
      component: () => import("@/views/auth/LoginView.vue"),
      meta: { title: "로그인", guestOnly: true },
    },
    // SCR-21
    {
      path: "/mypage",
      name: "mypage",
      component: () => import("@/views/mypage/MyInfoView.vue"),
      meta: { title: "내 정보", requiresAuth: true },
    },
    // SCR-22
    {
      path: "/mypage/courses",
      name: "my-courses",
      component: () => import("@/views/mypage/MyCoursesView.vue"),
      meta: { title: "내 길", requiresAuth: true },
    },
    // SCR-24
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
