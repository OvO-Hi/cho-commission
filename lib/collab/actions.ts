// Live2D 신청서 제출 직전에 부르는 서버 액션. 고른 협업 작가가 지금도 공개 상태인지
// DB 에서 다시 확인하고, 남은 작가만 스냅샷(commissions.collab_artists 형식) 으로 돌려준다.
// 신청서를 오래 열어 둔 사이 비공개나 삭제된 작가는 빠지고, 할인 값도 지금 저장된 값을 쓴다.
//
// "use server" 파일이라 클라이언트 번들에는 호출 stub 만 들어간다 (lib/i18n/locale-actions 와 같은 방식).

"use server";

import { createClient } from "@/lib/supabase/server";
import type { CommissionCollabSnapshot, Language } from "@/types/database";

export type CollabSelectionEntry = {
  // translation_key (공개 페이지의 CollabArtist.id)
  id: string;
  // 신청서에 보였던 값의 언어 (가격표 통화). 이 언어 row 가 없으면 ko row 를 쓴다.
  language: Language;
};

const LANGS: readonly Language[] = ["ko", "en", "jp"];
const MAX_ENTRIES = 50;

// 확인에 실패하면 null. 호출 쪽이 처리 방법을 정한다.
export async function verifyCollabSelection(
  entries: CollabSelectionEntry[],
): Promise<CommissionCollabSnapshot[] | null> {
  if (!Array.isArray(entries)) return [];
  const clean = entries
    .filter(
      (e) =>
        !!e &&
        typeof e.id === "string" &&
        e.id.length > 0 &&
        LANGS.includes(e.language),
    )
    .slice(0, MAX_ENTRIES);
  if (clean.length === 0) return [];

  const supabase = createClient();
  // 관리자로 로그인한 상태면 RLS 가 비공개 row 까지 열어 주므로 조건을 명시한다.
  const { data, error } = await supabase
    .from("collab_artists")
    .select("translation_key, language, title, discount_type, discount_value")
    .eq("is_published", true)
    .in(
      "translation_key",
      clean.map((e) => e.id),
    );
  if (error) {
    console.error("[collab] selection verify failed:", error.message);
    return null;
  }

  const rows = data ?? [];
  const result: CommissionCollabSnapshot[] = [];
  const seen = new Set<string>();
  for (const entry of clean) {
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    const sameKey = rows.filter((r) => r.translation_key === entry.id);
    const row =
      sameKey.find((r) => r.language === entry.language) ??
      sameKey.find((r) => r.language === "ko");
    if (!row) continue;
    result.push({
      title: row.title,
      discount_type: row.discount_type,
      discount_value: row.discount_value,
      language: row.language,
    });
  }
  return result;
}
