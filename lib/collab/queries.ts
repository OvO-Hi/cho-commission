// 협업 작가 공개 조회 (server). collab_artists 에서 공개 작가만, 언어 fallback 은
// 다른 다국어 테이블과 같은 fetchListWithFallback (선택 언어가 비면 ko 전체).
//
// RLS 공개 정책이 is_published = true 만 열어 주지만, 관리자로 로그인한 상태로 공개 페이지를
// 볼 때는 ALL 정책으로 비공개 row 까지 읽히므로 쿼리에도 조건을 명시한다.

import { fetchListWithFallback } from "@/lib/i18n/fetchWithFallback";
import { createClient } from "@/lib/supabase/server";
import type { CollabArtistRow, Language } from "@/types/database";

import type { CollabArtist } from "./types";

function toView(row: CollabArtistRow): CollabArtist {
  return {
    id: row.translation_key,
    category: row.category,
    title: row.title,
    description: row.description,
    discount_type: row.discount_type,
    discount_value: row.discount_value,
    link_url: row.link_url ?? "",
    sort_order: row.order_num,
    language: row.language,
  };
}

export async function getCollabArtists(
  locale: Language,
): Promise<CollabArtist[]> {
  const supabase = createClient();
  const rows = await fetchListWithFallback(async (lang) => {
    const res = await supabase
      .from("collab_artists")
      .select("*")
      .eq("is_published", true)
      .eq("language", lang)
      .order("order_num", { ascending: true });
    if (res.error) {
      console.error("[collab] fetch failed:", res.error.message);
    }
    return res.data ?? [];
  }, locale);
  return rows.map(toView);
}
