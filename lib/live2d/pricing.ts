// Live2D 가격표 데이터 (메인 가격 + 메인 타입별 추가금). 공개 Live2D 페이지와
// 어드민 협업 작가 미리보기가 같이 쓴다. 서버에서만 부른다 (supabase server client 를 받는다).
//
// 메인 가격 + 메인 타입별 추가금 (illust/rigging) 을 각각 별도 fetch.
// fetchListWithFallback 가 list 전체 단위 fallback 이라 합쳐 fetch 하면
// 한 그룹만 비어있는 locale 에서 그 그룹이 KO fallback 분기를 못 타고 사라짐.

import type { SupabaseClient } from "@supabase/supabase-js";

import { fetchListWithFallback } from "@/lib/i18n/fetchWithFallback";
import type { Database, Language, PriceItem } from "@/types/database";

export type Live2DPricing = {
  mains: PriceItem[];
  addonsIllust: PriceItem[];
  addonsRigging: PriceItem[];
};

export async function getLive2DPricing(
  supabase: SupabaseClient<Database>,
  locale: Language,
): Promise<Live2DPricing> {
  const [mains, addonsIllust, addonsRigging] = await Promise.all([
    fetchListWithFallback(async (lang) => {
      const res = await supabase
        .from("price_items")
        .select("*")
        .eq("category", "live2d")
        .eq("is_addon", false)
        .eq("language", lang)
        .order("order_num", { ascending: true });
      return res.data ?? [];
    }, locale),
    fetchListWithFallback(async (lang) => {
      const res = await supabase
        .from("price_items")
        .select("*")
        .eq("category", "live2d")
        .eq("is_addon", true)
        .eq("main_type", "illust")
        .eq("language", lang)
        .order("order_num", { ascending: true });
      return res.data ?? [];
    }, locale),
    fetchListWithFallback(async (lang) => {
      const res = await supabase
        .from("price_items")
        .select("*")
        .eq("category", "live2d")
        .eq("is_addon", true)
        .eq("main_type", "rigging")
        .eq("language", lang)
        .order("order_num", { ascending: true });
      return res.data ?? [];
    }, locale),
  ]);
  return { mains, addonsIllust, addonsRigging };
}
