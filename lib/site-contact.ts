// 사이트 연락처(X, 이메일) 를 settings 테이블에서 읽는 server 헬퍼.
// 메인 페이지(app/page.tsx) 와 같은 키(SETTING_KEYS.snsX / snsEmail) 와 같은 기본값을 쓴다.

import { SETTING_KEYS } from "@/lib/admin/setting-keys";
import { fetchListWithFallback } from "@/lib/i18n/fetchWithFallback";
import { createClient } from "@/lib/supabase/server";
import type { Language } from "@/types/database";

export const DEFAULT_CONTACT = {
  x: "@cho__913",
  email: "chocano8913@gmail.com",
};

export type SiteContact = { x: string; email: string };

export async function getSiteContact(locale: Language): Promise<SiteContact> {
  const supabase = createClient();
  const rows = await fetchListWithFallback(async (lang) => {
    const res = await supabase
      .from("settings")
      .select("key,value")
      .in("key", [SETTING_KEYS.snsX, SETTING_KEYS.snsEmail])
      .eq("language", lang);
    return res.data ?? [];
  }, locale);
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    x: map.get(SETTING_KEYS.snsX)?.trim() || DEFAULT_CONTACT.x,
    email: map.get(SETTING_KEYS.snsEmail)?.trim() || DEFAULT_CONTACT.email,
  };
}
