const KEY = "hyangdo.anonId";

/** 방문자의 익명 식별자. 처음 한 번 만들어 두고 조회 기록 요청의 X-Anon-Id 헤더로 보낸다. */
export function getAnonId(): string {
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
  }
  return id;
}
