// 어드민 서버 페이지에서 글로벌 AI 번역 토글을 읽는 헬퍼.
// 기존 페이지들(notices/pricing/process)과 같은 조회: settings 의 ai_translation_enabled ko row.

import { SETTING_KEYS } from "@/lib/admin/setting-keys";
import { createClient } from "@/lib/supabase/server";

export async function getAiTranslationEnabled(): Promise<boolean> {
  const supabase = createClient();
  const { data } = await supabase
    .from("settings")
    .select("value")
    .eq("key", SETTING_KEYS.aiTranslationEnabled)
    .eq("language", "ko")
    .maybeSingle();
  return data?.value === "true";
}
