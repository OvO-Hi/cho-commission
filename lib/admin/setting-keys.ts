// settings 테이블의 메인 페이지용 키 컨벤션.
// 서버 컴포넌트와 클라이언트 컴포넌트 양쪽에서 안전하게 import 가능하도록
// 'use client' / 서버 의존성이 없는 단독 모듈로 분리합니다.
//
// 새 키 추가 시 여기에만 추가하면 어드민/사용자 페이지가 동일한 식별자를 공유합니다.
export const SETTING_KEYS = {
  intro: "intro_text",
  snsX: "sns_x",
  snsEmail: "sns_email",
  // AI 자동 번역 글로벌 토글. 다른 키들과 달리 row-per-language 가 아니라
  // ko row 한 개만 두고 그것을 글로벌 boolean 으로 사용 (마이그레이션 003).
  aiTranslationEnabled: "ai_translation_enabled",
  // 모델 구매 안내 모달 문구 (마이그레이션 010). 언어별 row. 어드민 "모델 판매 관리 > 구매 안내 문구".
  // 기존 사이트 설정 화면은 자기 키만 골라 읽고 쓰므로 이 키들과 섞이지 않는다.
  modelGuideTitle: "model_guide_title",
  modelGuideBody1: "model_guide_body1",
  modelGuideBody2: "model_guide_body2",
  modelGuideClosing: "model_guide_closing",
} as const;

export const MODEL_GUIDE_KEYS = [
  SETTING_KEYS.modelGuideTitle,
  SETTING_KEYS.modelGuideBody1,
  SETTING_KEYS.modelGuideBody2,
  SETTING_KEYS.modelGuideClosing,
] as const;
