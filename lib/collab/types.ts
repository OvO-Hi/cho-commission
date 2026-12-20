// 공개 페이지가 받는 협업 작가 한 명 (한 언어로 풀린 값).
// id 는 DB row id 가 아니라 translation_key: 언어를 바꿔도 같은 작가로 취급해야
// sessionStorage 의 선택값과 가격 언어(price row 언어) 쪽 작가가 서로 이어진다.

import type { CollabDiscountType, Language } from "@/types/database";

export type DiscountType = CollabDiscountType;

export type CollabArtist = {
  id: string;
  category: string;
  title: string;
  description: string;
  discount_type: DiscountType;
  // percent 면 % 수치, fixed 면 language 통화 금액.
  discount_value: number;
  link_url: string;
  sort_order: number;
  // 이 값이 어느 언어 row 인지. formatPrice 에 그대로 넘긴다.
  language: Language;
};
