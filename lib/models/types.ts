// 공개 모델 판매 페이지가 받는 타입 (한 언어로 풀린 값).

import type { Language, SaleModelStatus } from "@/types/database";

export type { SaleModelStatus };

export type SaleModel = {
  id: string;
  slug: string;
  name: string;
  price: number;
  status: SaleModelStatus;
  thumbnail: string | null;
  images: string[];
  youtube_url: string | null;
  description: string;
  // 한 줄에 한 항목인 여러 줄 텍스트. 화면에서 splitLines 로 목록 렌더링.
  included_files: string;
  included_elements: string;
  sort_order: number;
  // 가격 표기(formatPrice) 에 넘길 row 언어.
  language: Language;
};

// 구매 문의 모달 문구. title / paragraphs / closing 은 settings(model_guide_*) 에서,
// 소제목과 연락처 라벨은 고정값.
export type ModelPurchaseGuide = {
  title: string;
  paragraphs: string[];
  contactHeading: string;
  xLabel: string;
  emailLabel: string;
  closing: string;
};
