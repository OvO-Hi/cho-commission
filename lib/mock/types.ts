// 2026-12 추가 기능(협업 작가 / 모델 판매) 의 데이터 타입.
//
// 1단계는 목업, 2단계에서 Supabase 테이블로 옮긴다. 사용자 페이지가 받는 타입
// (CollabArtist / SaleModel) 은 기존 price_items 처럼 "한 언어로 풀린 row" 모양이라
// 2단계에서 row-per-language 테이블 + fetchListWithFallback 으로 바꿔도 화면 코드는 그대로다.
// 목업 원본(Mock*) 만 언어별 값을 한 객체에 들고 있다.

import type { Language } from "@/types/database";

export type Localized<T> = Record<Language, T>;

export type DiscountType = "percent" | "fixed";

// 협업 작가 카드 1장. discount_value 는 percent 면 % 수치, fixed 면 language 통화 금액.
export type CollabArtist = {
  id: string;
  category: string;
  title: string;
  description: string;
  discount_type: DiscountType;
  discount_value: number;
  link_url: string;
  sort_order: number;
  // 이 row 의 텍스트/금액이 어느 언어 값인지. formatPrice 에 그대로 넘긴다.
  language: Language;
};

export type MockCollabArtist = Omit<
  CollabArtist,
  "category" | "title" | "description" | "discount_value" | "language"
> & {
  category: Localized<string>;
  title: Localized<string>;
  description: Localized<string>;
  // percent 는 언어와 무관하지만 타입을 하나로 두기 위해 세 언어에 같은 값을 넣는다.
  discount_value: Localized<number>;
};

export type SaleModelStatus = "on_sale" | "sold_out";

export type SaleModel = {
  id: string;
  slug: string;
  name: string;
  price: number;
  status: SaleModelStatus;
  thumbnail: string;
  images: string[];
  youtube_url: string | null;
  description: string;
  // 아래 세 필드는 줄바꿈으로 항목을 나눈 여러 줄 텍스트. 2단계 어드민에서 textarea 로
  // 한 줄에 한 항목씩 입력하는 방식과 맞췄고, 화면에서는 splitLines 로 목록 렌더링한다.
  included_files: string;
  included_elements: string;
  terms: string;
  sort_order: number;
  language: Language;
};

export type MockSaleModel = Omit<
  SaleModel,
  | "name"
  | "price"
  | "description"
  | "included_files"
  | "included_elements"
  | "terms"
  | "language"
> & {
  name: Localized<string>;
  price: Localized<number>;
  description: Localized<string>;
  included_files: Localized<string>;
  included_elements: Localized<string>;
  terms: Localized<string>;
};
