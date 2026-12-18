// 모델 상세의 "이용 규약" 공통 블록 데이터.
//
// 기존 /notice 페이지(app/notice/page.tsx) 와 똑같은 쿼리로 읽는다 (읽기 전용).
//   - 공지사항 목록: notices (category = common) 를 fetchListWithFallback 으로 읽고
//     section = "notice" 의 첫 row 만 쓴다 (1섹션 = 1행 정책, 언어 fallback 도 notice 페이지와 동일).
//   - 저작권 범위 표: copyright_rules / copyright_columns / copyright_rule_values 를 order_num 순으로.
// 문구를 따로 두지 않으므로 어드민에서 공지사항이나 저작권 표를 고치면 여기에도 그대로 반영된다.

import { createClient } from "@/lib/supabase/server";
import { fetchListWithFallback } from "@/lib/i18n/fetchWithFallback";
import type {
  CopyrightColumn,
  CopyrightRule,
  CopyrightRuleValue,
  Language,
} from "@/types/database";

export type CommonTermsData = {
  // 공지사항 섹션의 리치 HTML (sanitize 전). 비어 있으면 "".
  noticeHtml: string;
  rules: CopyrightRule[];
  columns: CopyrightColumn[];
  values: CopyrightRuleValue[];
};

export async function getCommonTerms(locale: Language): Promise<CommonTermsData> {
  const supabase = createClient();

  const [noticesData, rulesRes, columnsRes, valuesRes] = await Promise.all([
    fetchListWithFallback(async (lang) => {
      const res = await supabase
        .from("notices")
        .select("*")
        .eq("category", "common")
        .eq("language", lang)
        .order("order_num", { ascending: true });
      return res.data ?? [];
    }, locale),
    supabase
      .from("copyright_rules")
      .select("*")
      .order("order_num", { ascending: true }),
    supabase
      .from("copyright_columns")
      .select("*")
      .order("order_num", { ascending: true }),
    supabase.from("copyright_rule_values").select("*"),
  ]);

  if (rulesRes.error) {
    console.error("[model-terms] failed to fetch rules:", rulesRes.error.message);
  }
  if (columnsRes.error) {
    console.error("[model-terms] failed to fetch columns:", columnsRes.error.message);
  }
  if (valuesRes.error) {
    console.error("[model-terms] failed to fetch values:", valuesRes.error.message);
  }

  const noticeRow = noticesData.find((n) => n.section === "notice");

  return {
    noticeHtml: noticeRow?.content ?? "",
    rules: rulesRes.data ?? [],
    columns: columnsRes.data ?? [],
    values: valuesRes.data ?? [],
  };
}
