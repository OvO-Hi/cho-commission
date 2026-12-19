// 사이트 밖으로 나가는 고정 링크. 상단 메뉴(app/page.tsx) 와 샘플 페이지 버튼이 같은 값을 쓴다.

// 외부 포트폴리오 사이트 (상단 메뉴 Portfolio).
export const PORTFOLIO_URL = "https://cho-works.vercel.app";

// 포트폴리오 사이트의 작업물 목록. 샘플 페이지 하단 "더 많은 샘플로 이동" 버튼.
export const PORTFOLIO_WORKS_URL = new URL("/works", PORTFOLIO_URL).toString();
