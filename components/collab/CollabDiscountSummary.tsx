"use client";

import { sumCollabDiscounts } from "@/lib/collab/discount";
import { formatPrice } from "@/lib/i18n/formatPrice";
import {
  formatCollabDiscountText,
  getPageMessages,
} from "@/lib/i18n/page-messages";
import type { CollabArtist } from "@/lib/collab/types";
import type { Language } from "@/types/database";

import { useCollabSelection } from "./CollabSelectionProvider";

// 가격표 위 "협업 할인 적용 중" 한 줄. 선택이 없으면 렌더하지 않는다.
//   artists        : 페이지 locale 로 풀린 목록 (작가 이름 표시용)
//   pricingArtists : 가격 row language 로 풀린 목록 (할인 금액 표시용, 가격 카드와 같은 통화)
export default function CollabDiscountSummary({
  artists,
  pricingArtists,
  locale,
}: {
  artists: CollabArtist[];
  pricingArtists: CollabArtist[];
  locale: Language;
}) {
  const m = getPageMessages(locale);
  const { selectedIds, clear } = useCollabSelection();
  // live region 은 내용이 바뀌기 전부터 DOM 에 있어야 낭독되므로 빈 래퍼는 항상 둔다.
  if (selectedIds.length === 0) return <div role="status" />;

  const names = artists
    .filter((a) => selectedIds.includes(a.id))
    .map((a) => a.title);
  const pricing = pricingArtists.filter((a) => selectedIds.includes(a.id));
  const { percent, fixed } = sumCollabDiscounts(pricing);
  const parts: string[] = [];
  if (percent > 0) parts.push(`${percent}%`);
  if (fixed > 0) parts.push(formatPrice(fixed, pricing[0]?.language ?? locale));

  return (
    <div className="collab-summary" role="status">
      <div className="collab-summary-body">
        <span className="collab-summary-label">{m.collab_applied_label}</span>
        <span className="collab-summary-text">
          {names.join(", ")}
          {parts.length > 0 && (
            <strong className="collab-summary-amount">
              {formatCollabDiscountText(locale, parts)}
            </strong>
          )}
        </span>
        <span className="collab-summary-note">{m.collab_applies_to}</span>
      </div>
      <button type="button" className="collab-summary-clear" onClick={clear}>
        {m.collab_clear_all}
      </button>
    </div>
  );
}
