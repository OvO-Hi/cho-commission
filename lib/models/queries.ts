// 모델 판매 공개 조회 (server).
//
// - sale_models: 공개 모델만. 목록은 fetchListWithFallback (선택 언어가 비면 ko 전체),
//   상세는 fetchSingleWithFallback (선택 언어 row 가 없으면 ko row). 비공개 모델은 상세도 null → 404.
//   RLS 공개 정책이 is_published 만 열지만, 관리자로 로그인한 채 공개 페이지를 볼 때를 위해 조건을 명시한다.
// - 구매 안내 문구: settings 의 model_guide_* 키. 기존 settings 조회와 같은 fetchListWithFallback.
// - 이용 규약: model_term_notices + model_copyright_* (모델 판매 전용, 커미션 공지와 별개).

import { MODEL_GUIDE_KEYS, SETTING_KEYS } from "@/lib/admin/setting-keys";
import { MODEL_GUIDE_FIXED } from "@/lib/models/guide";
import {
  fetchListWithFallback,
  fetchSingleWithFallback,
} from "@/lib/i18n/fetchWithFallback";
import { createClient } from "@/lib/supabase/server";
import type {
  CopyrightColumn,
  CopyrightRuleValue,
  Language,
  ModelCopyrightRule,
  SaleModelRow,
} from "@/types/database";

import type { ModelPurchaseGuide, SaleModel } from "./types";

function toView(row: SaleModelRow): SaleModel {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    price: row.price,
    status: row.status,
    thumbnail: row.thumbnail_url,
    images: row.image_urls ?? [],
    youtube_url: row.youtube_url,
    description: row.description,
    included_files: row.included_files,
    included_elements: row.included_elements,
    sort_order: row.order_num,
    language: row.language,
  };
}

export async function getSaleModels(locale: Language): Promise<SaleModel[]> {
  const supabase = createClient();
  const rows = await fetchListWithFallback(async (lang) => {
    const res = await supabase
      .from("sale_models")
      .select("*")
      .eq("is_published", true)
      .eq("language", lang)
      .order("order_num", { ascending: true });
    if (res.error) console.error("[models] list fetch failed:", res.error.message);
    return res.data ?? [];
  }, locale);
  return rows.map(toView);
}

export async function getSaleModelBySlug(
  slug: string,
  locale: Language,
): Promise<SaleModel | null> {
  const supabase = createClient();
  const row = await fetchSingleWithFallback(async (lang) => {
    const res = await supabase
      .from("sale_models")
      .select("*")
      .eq("slug", slug)
      .eq("is_published", true)
      .eq("language", lang)
      .maybeSingle();
    if (res.error) console.error("[models] detail fetch failed:", res.error.message);
    return res.data ?? null;
  }, locale);
  return row ? toView(row) : null;
}

// 소제목과 연락처 라벨은 관리 대상이 아닌 고정값 (lib/models/guide.ts).
const GUIDE_FIXED = MODEL_GUIDE_FIXED;

export async function getModelPurchaseGuide(
  locale: Language,
): Promise<ModelPurchaseGuide> {
  const supabase = createClient();
  const rows = await fetchListWithFallback(async (lang) => {
    const res = await supabase
      .from("settings")
      .select("key,value")
      .in("key", [...MODEL_GUIDE_KEYS])
      .eq("language", lang);
    if (res.error) console.error("[models] guide fetch failed:", res.error.message);
    return res.data ?? [];
  }, locale);
  const map = new Map(rows.map((r) => [r.key, r.value.trim()]));
  return {
    title: map.get(SETTING_KEYS.modelGuideTitle) ?? "",
    paragraphs: [
      map.get(SETTING_KEYS.modelGuideBody1) ?? "",
      map.get(SETTING_KEYS.modelGuideBody2) ?? "",
    ].filter((p) => p !== ""),
    closing: map.get(SETTING_KEYS.modelGuideClosing) ?? "",
    ...GUIDE_FIXED,
  };
}

export type ModelTermsData = {
  // 공지 목록 리치 HTML (sanitize 전). 없으면 "".
  noticeHtml: string;
  rules: ModelCopyrightRule[];
  columns: CopyrightColumn[];
  values: CopyrightRuleValue[];
};

export async function getModelTerms(locale: Language): Promise<ModelTermsData> {
  const supabase = createClient();
  const [notices, rulesRes, columnsRes, valuesRes] = await Promise.all([
    fetchListWithFallback(async (lang) => {
      const res = await supabase
        .from("model_term_notices")
        .select("*")
        .eq("language", lang);
      if (res.error) console.error("[models] terms fetch failed:", res.error.message);
      return res.data ?? [];
    }, locale),
    supabase
      .from("model_copyright_rules")
      .select("*")
      .order("order_num", { ascending: true }),
    supabase
      .from("model_copyright_columns")
      .select("*")
      .order("order_num", { ascending: true }),
    supabase.from("model_copyright_rule_values").select("*"),
  ]);
  if (rulesRes.error) console.error("[models] rules fetch failed:", rulesRes.error.message);
  if (columnsRes.error) console.error("[models] columns fetch failed:", columnsRes.error.message);
  if (valuesRes.error) console.error("[models] values fetch failed:", valuesRes.error.message);

  return {
    noticeHtml: notices[0]?.content ?? "",
    rules: rulesRes.data ?? [],
    columns: columnsRes.data ?? [],
    values: valuesRes.data ?? [],
  };
}
