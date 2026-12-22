import SaleModelsManager from "@/components/admin/models/SaleModelsManager";
import { getAiTranslationEnabled } from "@/lib/admin/ai-toggle";
import { getCurrentLocale } from "@/lib/i18n/locale";
import {
  getModelPurchaseGuide,
  getModelTerms,
} from "@/lib/models/queries";
import { getSiteContact } from "@/lib/site-contact";
import { createClient } from "@/lib/supabase/server";
import type { Language } from "@/types/database";

import type { ModelPreviewContext } from "@/components/admin/models/ModelPreview";

const LANGS: Language[] = ["ko", "en", "jp"];

// 편집 화면 미리보기용: 언어별 연락처, 구매 안내 문구, 이용 규약 (공개 상세와 같은 조회 함수).
async function getPreviewContexts(): Promise<Record<Language, ModelPreviewContext>> {
  const entries = await Promise.all(
    LANGS.map(async (lang) => {
      const [contact, guide, terms] = await Promise.all([
        getSiteContact(lang),
        getModelPurchaseGuide(lang),
        getModelTerms(lang),
      ]);
      return [lang, { contact, guide, terms }] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<Language, ModelPreviewContext>;
}

export const dynamic = "force-dynamic";

// 모델 판매 관리 > 모델. 가격은 언어별 3칸을 한 화면에서 입력하므로 세 언어 row 를 모두 읽는다.
export default async function AdminSaleModelsPage() {
  const supabase = createClient();
  const locale = await getCurrentLocale();

  const [rowsRes, aiTranslationEnabled, previewContexts] = await Promise.all([
    supabase
      .from("sale_models")
      .select("*")
      .order("order_num", { ascending: true }),
    getAiTranslationEnabled(),
    getPreviewContexts(),
  ]);

  if (rowsRes.error) {
    console.error("[admin/sale-models] fetch failed:", rowsRes.error.message);
  }

  return (
    <SaleModelsManager
      initialRows={rowsRes.data ?? []}
      locale={locale}
      aiTranslationEnabled={aiTranslationEnabled}
      previewContexts={previewContexts}
    />
  );
}
