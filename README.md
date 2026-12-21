# 향도 프론트엔드

팔도 주민이 길잡이가 되는 곳, 향도의 웹 화면. Vue 3 SPA이고 [Vite+](https://viteplus.dev/guide/)(`vp`)로 개발한다.

설계 문서는 [Hyangdo/specs](https://github.com/Hyangdo/specs)에 있다. 화면은 `06_화면_설계서.md`, API는 `07_REST_API_명세.md`를 따른다.

## 시작하기

```sh
vp install            # 의존성 설치
cp .env.example .env.local
vp dev                # 개발 서버. /api 요청은 백엔드(기본 http://localhost:8080)로 넘긴다
```

| 명령           | 하는 일                                  |
| -------------- | ---------------------------------------- |
| `vp dev`       | 개발 서버                                |
| `vp check`     | 포맷, 린트, 타입 검사 (`--fix`로 고치기) |
| `vp test`      | 단위 테스트 (Vitest)                     |
| `vp run build` | 타입 검사 후 프로덕션 빌드               |

커밋할 때 바뀐 파일에 `vp check --fix`가 자동으로 돈다.

## 폴더

```
src/
  api/         Axios 인스턴스(http.ts), 인터셉터, 공통 타입, 도메인별 API 함수
  stores/      Pinia 스토어: auth, region, courseDraft
  router/      화면 목록(SCR-01~24)의 경로와 접근 제어
  layouts/     공통 레이아웃(상단 메뉴)
  components/  여러 화면이 같이 쓰는 컴포넌트
  views/       화면. 파일마다 화면 ID가 적혀 있다
  lib/         브라우저 저장소, 익명 식별자 같은 작은 도구
  assets/      전역 스타일
```

## 화면을 만들 때

- `views/`의 화면은 지금 `ScreenStub`만 그린다. 구현하면서 걷어낸다.
- API 함수는 `src/api/`에 도메인별 파일로 추가하고 `http`를 쓴다. 토큰 헤더는 인터셉터가 붙인다.
- 서버 오류 본문은 `toApiError(error)`로 꺼낸다 (`code`, `message`, `fieldErrors`).
- 회원 전용 화면은 라우트에 `meta: { requiresAuth: true }`를 붙인다.

## 카카오맵 개발 설정

길 만들기 화면은 카카오맵 Web SDK를 사용한다. 카카오디벨로퍼스에서 카카오맵 사용을 활성화하고 JavaScript 키에 개발 도메인 `http://localhost:5173`을 등록한다. 다른 포트를 쓰면 해당 주소도 등록한다.

`.env.local`의 `VITE_KAKAO_MAP_APP_KEY`에 JavaScript 키를 넣고 개발 서버를 다시 시작한다. 브라우저에 노출되는 설정이므로 REST API 키나 어드민 키를 넣지 않는다. 실제 키는 커밋하지 않는다.
