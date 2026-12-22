// 구매 문의 모달의 고정 표기 (관리 대상이 아님). 공개 조회(queries) 와 어드민 구매 안내 문구 미리보기가 같이 쓴다.
// queries.ts 는 서버 전용 supabase 를 불러와 클라이언트에서 import 할 수 없어 따로 둔다.
export const MODEL_GUIDE_FIXED = {
  contactHeading: "CONTACT",
  xLabel: "X (Twitter)",
  emailLabel: "E-mail",
};
