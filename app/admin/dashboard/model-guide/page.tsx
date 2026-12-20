import ModelGuideManager from "@/components/admin/models/ModelGuideManager";
import { getAiTranslationEnabled } from "@/lib/admin/ai-toggle";
import { MODEL_GUIDE_KEYS } from "@/lib/admin/setting-keys";
import { getCurrentLocale } from "@/lib/i18n/locale";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// 모델 판매 관리 > 구매 안내 문구. settings 의 model_guide_* 키만 읽고 쓴다 (사이트 설정 키와 분리).
export default async function AdminModelGuidePage() {
  const supabase = createClient();
  const locale = await getCurrentLocale();

  const [res, aiTranslationEnabled] = await Promise.all([
    supabase
      .from("settings")
      .select("key,value")
      .in("key", [...MODEL_GUIDE_KEYS])
      .eq("language", locale),
    getAiTranslationEnabled(),
  ]);
  if (res.error) {
    console.error("[admin/model-guide] fetch failed:", res.error.message);
  }
  const values: Record<string, string> = {};
  for (const r of res.data ?? []) values[r.key] = r.value;

  return (
    <ModelGuideManager
      initial={values}
      locale={locale}
      aiTranslationEnabled={aiTranslationEnabled}
    />
  );
}
