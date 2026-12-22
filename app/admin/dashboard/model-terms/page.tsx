import ModelTermsManager from "@/components/admin/models/ModelTermsManager";
import { getAiTranslationEnabled } from "@/lib/admin/ai-toggle";
import { getCurrentLocale } from "@/lib/i18n/locale";
import { createClient } from "@/lib/supabase/server";
import type { CopyrightRule, Language } from "@/types/database";

export const dynamic = "force-dynamic";

// 모델 판매 관리 > 이용 규약. 커미션 공지(공지 관리)와 별개인 모델 판매 전용 데이터.
export default async function AdminModelTermsPage() {
  const supabase = createClient();
  const locale = await getCurrentLocale();

  const [noticeRes, rulesRes, columnsRes, valuesRes, aiTranslationEnabled] =
    await Promise.all([
      // 세 언어를 모두 읽는다: 편집은 현재 언어 row, 미리보기는 다른 언어의 저장된 내용도 쓴다.
      supabase.from("model_term_notices").select("*"),
      supabase
        .from("model_copyright_rules")
        .select("*")
        .order("order_num", { ascending: true }),
      supabase
        .from("model_copyright_columns")
        .select("*")
        .order("order_num", { ascending: true }),
      supabase.from("model_copyright_rule_values").select("*"),
      getAiTranslationEnabled(),
    ]);

  for (const [name, res] of [
    ["notice", noticeRes],
    ["rules", rulesRes],
    ["columns", columnsRes],
    ["values", valuesRes],
  ] as const) {
    if (res.error) {
      console.error(`[admin/model-terms] fetch ${name} failed:`, res.error.message);
    }
  }

  const notices = noticeRes.data ?? [];
  const savedNotices: Record<Language, string> = { ko: "", en: "", jp: "" };
  for (const n of notices) savedNotices[n.language] = n.content;

  return (
    <ModelTermsManager
      initialNotice={notices.find((n) => n.language === locale) ?? null}
      savedNotices={savedNotices}
      // 표 편집기는 copyright_* 행 타입을 받는다. 모델 표는 같은 컬럼 + source_id 라 그대로 넘긴다.
      initialRules={(rulesRes.data ?? []) as unknown as CopyrightRule[]}
      initialColumns={columnsRes.data ?? []}
      initialValues={valuesRes.data ?? []}
      locale={locale}
      aiTranslationEnabled={aiTranslationEnabled}
    />
  );
}
