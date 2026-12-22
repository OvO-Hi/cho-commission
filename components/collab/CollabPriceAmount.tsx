"use client";

import { applyCollabDiscounts } from "@/lib/collab/discount";
import { formatPrice } from "@/lib/i18n/formatPrice";
import type { CollabArtist } from "@/lib/collab/types";
import type { Language } from "@/types/database";

import { useCollabSelection } from "./CollabSelectionProvider";

// 가격 카드의 메인 금액. 할인 대상 카드(일러스트 + 리깅) 이고 선택된 협업 작가가 있으면
// 원래 금액은 취소선, 옆에 할인 금액을 보여준다.
//
// pricingArtists 는 가격 row 와 같은 language 로 풀린 협업 작가 목록이어야 한다.
// (가격이 KO fallback 인데 EN 정액 할인을 빼면 통화가 섞이기 때문)
export default function CollabPriceAmount({
  price,
  language,
  eligible,
  pricingArtists,
  labels,
}: {
  price: number;
  language: Language;
  eligible: boolean;
  pricingArtists: CollabArtist[];
  labels: { original: string; discounted: string };
}) {
  const { selectedIds } = useCollabSelection();
  const selected = eligible
    ? pricingArtists.filter((a) => selectedIds.includes(a.id))
    : [];
  const discounted =
    selected.length > 0 ? applyCollabDiscounts(price, selected) : price;

  if (discounted === price) {
    return (
      <p className="l2d-pricecard-amount">{formatPrice(price, language)}</p>
    );
  }

  return (
    <p className="l2d-pricecard-amount collab-price">
      <span className="sr-only">{labels.original} </span>
      <s className="collab-price-original">{formatPrice(price, language)}</s>
      <span className="sr-only">, {labels.discounted} </span>
      <span>{formatPrice(discounted, language)}</span>
    </p>
  );
}
