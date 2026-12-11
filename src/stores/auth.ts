import { computed, ref } from "vue";
import { defineStore } from "pinia";
import * as authApi from "@/api/auth";
import * as membersApi from "@/api/members";
import type { Member, MemberDetail } from "@/api/types";
import { readJson, writeJson } from "@/lib/storage";

const TOKEN_KEY = "hyangdo.token";
const MEMBER_KEY = "hyangdo.member";

export const useAuthStore = defineStore("auth", () => {
  const token = ref<string | null>(localStorage.getItem(TOKEN_KEY));
  const member = ref<Member | null>(readJson<Member>(localStorage, MEMBER_KEY));

  const isLoggedIn = computed(() => token.value !== null && member.value !== null);
  const isAdmin = computed(() => isLoggedIn.value && member.value?.role === "ADMIN");

  function setMember(next: Member) {
    member.value = next;
    writeJson(localStorage, MEMBER_KEY, next);
  }

  /** 로그인 상태를 지운다. 서버는 호출하지 않는다. */
  function clear() {
    token.value = null;
    member.value = null;
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(MEMBER_KEY);
  }

  async function login(loginId: string, password: string) {
    const res = await authApi.login({ loginId, password });
    token.value = res.accessToken;
    localStorage.setItem(TOKEN_KEY, res.accessToken);
    setMember(res.member);
  }

  /** 로그아웃은 토큰을 지우는 것으로 끝난다. 서버 호출이 실패해도 로그아웃한다. */
  async function logout() {
    try {
      await authApi.logout();
    } catch {
      // 토큰이 이미 만료됐을 수 있다.
    } finally {
      clear();
    }
  }

  function applyDetail(detail: MemberDetail) {
    setMember({
      memberId: detail.memberId,
      loginId: detail.loginId,
      nickname: detail.nickname,
      regionCode: detail.regionCode,
      role: detail.role,
    });
  }

  /** 내 정보를 다시 받아 저장된 회원 정보를 맞춘다. */
  async function fetchMe() {
    const detail = await membersApi.getMe();
    applyDetail(detail);
    return detail;
  }

  async function updateMe(body: membersApi.UpdateMeRequest) {
    const detail = await membersApi.updateMe(body);
    applyDetail(detail);
    return detail;
  }

  async function withdraw(password: string) {
    await membersApi.withdraw(password);
    clear();
  }

  return { token, member, isLoggedIn, isAdmin, clear, login, logout, fetchMe, updateMe, withdraw };
});
