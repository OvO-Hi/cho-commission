import ModelTermsManager from "@/components/admin/models/ModelTermsManager";
import { getAiTranslationEnabled } from "@/lib/admin/ai-toggle";
import { getCurrentLocale } from "@/lib/i18n/locale";
import { createClient } from "@/lib/supabase/server";
import type { CopyrightRule } from "@/types/database";

export const dynamic = "force-dynamic";

// 모델 판매 관리 > 이용 규약. 커미션 공지(공지 관리)와 별개인 모델 판매 전용 데이터.
export default async function AdminModelTermsPage() {
  const supabase = createClient();
  const locale = await getCurrentLocale();

  const [noticeRes, rulesRes, columnsRes, valuesRes, aiTranslationEnabled] =
    await Promise.all([
      supabase
        .from("model_term_notices")
        .select("*")
        .eq("language", locale)
        .maybeSingle(),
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

  return (
    <ModelTermsManager
      initialNotice={noticeRes.data ?? null}
      // 표 편집기는 copyright_* 행 타입을 받는다. 모델 표는 같은 컬럼 + source_id 라 그대로 넘긴다.
      initialRules={(rulesRes.data ?? []) as unknown as CopyrightRule[]}
      initialColumns={columnsRes.data ?? []}
      initialValues={valuesRes.data ?? []}
      locale={locale}
      aiTranslationEnabled={aiTranslationEnabled}
    />
  );
}
