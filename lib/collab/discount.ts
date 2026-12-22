// 협업 할인 계산. React/브라우저 의존성 없는 순수 함수.
//
// 규칙
//   1. percent 할인을 먼저 모두 적용한다. 여러 개면 합산(10% + 5% = 15%), 최대 100%.
//   2. 그 다음 fixed 할인 금액을 모두 뺀다.
//   3. 결과는 0 미만이 되지 않고, 통화 최소 단위(정수)로 반올림한다.
// 예: 1,000,000 에 10% 와 100,000 동시 적용 → 900,000 - 100,000 = 800,000

import type { DiscountType } from "@/lib/collab/types";

export type CollabDiscountInput = {
  discount_type: DiscountType;
  discount_value: number;
};

export type CollabDiscountTotals = {
  percent: number;
  fixed: number;
};

// 선택된 할인들을 percent 합 / fixed 합으로 묶는다. 요약 문구 표시에도 쓴다.
export function sumCollabDiscounts(
  discounts: readonly CollabDiscountInput[],
): CollabDiscountTotals {
  let percent = 0;
  let fixed = 0;
  for (const d of discounts) {
    const v = Math.max(0, d.discount_value);
    if (d.discount_type === "percent") percent += v;
    else fixed += v;
  }
  return { percent: Math.min(percent, 100), fixed };
}

export function applyCollabDiscounts(
  basePrice: number,
  discounts: readonly CollabDiscountInput[],
): number {
  const { percent, fixed } = sumCollabDiscounts(discounts);
  const afterPercent = basePrice * (1 - percent / 100);
  return Math.max(0, Math.round(afterPercent - fixed));
}
