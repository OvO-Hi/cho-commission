import ModelGuideManager from "@/components/admin/models/ModelGuideManager";
import { getAiTranslationEnabled } from "@/lib/admin/ai-toggle";
import { MODEL_GUIDE_KEYS } from "@/lib/admin/setting-keys";
import { getCurrentLocale } from "@/lib/i18n/locale";
import { getSiteContact, type SiteContact } from "@/lib/site-contact";
import { createClient } from "@/lib/supabase/server";
import type { Language } from "@/types/database";

const LANGS: Language[] = ["ko", "en", "jp"];

export const dynamic = "force-dynamic";

// 모델 판매 관리 > 구매 안내 문구. settings 의 model_guide_* 키만 읽고 쓴다 (사이트 설정 키와 분리).
export default async function AdminModelGuidePage() {
  const supabase = createClient();
  const locale = await getCurrentLocale();

  // 세 언어를 모두 읽는다: 편집은 현재 언어, 미리보기는 언어를 바꿔 보고 고칠 수 있다.
  const [res, aiTranslationEnabled, contactList] = await Promise.all([
    supabase
      .from("settings")
      .select("key,value,language")
      .in("key", [...MODEL_GUIDE_KEYS]),
    getAiTranslationEnabled(),
    Promise.all(LANGS.map((l) => getSiteContact(l))),
  ]);
  if (res.error) {
    console.error("[admin/model-guide] fetch failed:", res.error.message);
  }
  // 그 언어 row 가 하나도 없으면 null (공개 페이지는 KO 로 대체).
  const values: Record<Language, Record<string, string> | null> = { ko: null, en: null, jp: null };
  for (const r of res.data ?? []) {
    const lang = r.language as Language;
    values[lang] = { ...(values[lang] ?? {}), [r.key]: r.value };
  }
  const contacts = Object.fromEntries(LANGS.map((l, i) => [l, contactList[i]])) as Record<
    Language,
    SiteContact
  >;

  return (
    <ModelGuideManager
      initial={values}
      contacts={contacts}
      locale={locale}
      aiTranslationEnabled={aiTranslationEnabled}
    />
  );
}
