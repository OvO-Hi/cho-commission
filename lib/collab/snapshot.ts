// 신청서에 기록하는 협업 작가 스냅샷 (commissions.collab_artists) 만들기, 읽기, 표기.
// 신청서, 완료 페이지, 어드민 신청 상세, 알림 메일이 같은 표기를 쓰도록 한곳에 둔다.

import { formatPrice } from "@/lib/i18n/formatPrice";
import type { CollabArtist } from "@/lib/collab/types";
import type { CommissionCollabSnapshot, Language } from "@/types/database";

const LANGS: readonly Language[] = ["ko", "en", "jp"];

export function toCollabSnapshot(
  artists: readonly CollabArtist[],
): CommissionCollabSnapshot[] {
  return artists.map((a) => ({
    title: a.title,
    discount_type: a.discount_type,
    discount_value: a.discount_value,
    language: a.language,
  }));
}

// DB jsonb, sessionStorage, 알림 API 본문처럼 모양을 믿을 수 없는 값을 걸러 읽는다.
// 이상한 항목은 버리고, 남는 게 없으면 빈 배열.
export function parseCollabSnapshot(value: unknown): CommissionCollabSnapshot[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (v): v is CommissionCollabSnapshot =>
      !!v &&
      typeof v === "object" &&
      typeof (v as CommissionCollabSnapshot).title === "string" &&
      ((v as CommissionCollabSnapshot).discount_type === "percent" ||
        (v as CommissionCollabSnapshot).discount_type === "fixed") &&
      typeof (v as CommissionCollabSnapshot).discount_value === "number" &&
      LANGS.includes((v as CommissionCollabSnapshot).language),
  );
}

// 할인 부분. 예) KO "10% 할인" / "₩100,000 할인", EN "10% off", JP "10% 割引"
export function formatCollabSnapshotDiscount(
  entry: CommissionCollabSnapshot,
  locale: Language,
): string {
  const amount =
    entry.discount_type === "percent"
      ? `${entry.discount_value}%`
      : formatPrice(entry.discount_value, entry.language);
  if (locale === "en") return `${amount} off`;
  if (locale === "jp") return `${amount} 割引`;
  return `${amount} 할인`;
}

// 한 항목. 예) "LB 작가님 (10% 할인)"
export function formatCollabSnapshotItem(
  entry: CommissionCollabSnapshot,
  locale: Language,
): string {
  return `${entry.title} (${formatCollabSnapshotDiscount(entry, locale)})`;
}

// 여러 항목을 한 줄로. 예) "LB 작가님 (10% 할인), 박루프 작가님 (₩100,000 할인)"
export function formatCollabSnapshotList(
  entries: readonly CommissionCollabSnapshot[],
  locale: Language,
): string {
  return entries.map((e) => formatCollabSnapshotItem(e, locale)).join(", ");
}
