import type { NewCourse } from "@/api/courses";
import { readJson, writeJson } from "@/lib/storage";

const KEY = "hyangdo.courseDraft";

/** 쓰다 만 새 길. 새로고침하거나 로그인이 풀려도 이어서 쓸 수 있게 브라우저에 둔다. */
export interface CourseDraft extends Omit<NewCourse, "sidoCode"> {
  sidoCode?: NewCourse["sidoCode"];
  savedAt: string;
}

export function readDraft(): CourseDraft | null {
  const draft = readJson<CourseDraft>(localStorage, KEY);
  // 형식이 바뀌었거나 깨진 값은 버린다.
  if (!draft || typeof draft.title !== "string" || !Array.isArray(draft.items)) {
    localStorage.removeItem(KEY);
    return null;
  }
  return draft;
}

export function writeDraft(draft: Omit<CourseDraft, "savedAt">) {
  writeJson(localStorage, KEY, { ...draft, savedAt: new Date().toISOString() });
}

export function clearDraft() {
  localStorage.removeItem(KEY);
}
