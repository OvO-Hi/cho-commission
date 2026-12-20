import SaleModelsManager from "@/components/admin/models/SaleModelsManager";
import { getAiTranslationEnabled } from "@/lib/admin/ai-toggle";
import { getCurrentLocale } from "@/lib/i18n/locale";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// 모델 판매 관리 > 모델. 가격은 언어별 3칸을 한 화면에서 입력하므로 세 언어 row 를 모두 읽는다.
export default async function AdminSaleModelsPage() {
  const supabase = createClient();
  const locale = await getCurrentLocale();

  const [rowsRes, aiTranslationEnabled] = await Promise.all([
    supabase
      .from("sale_models")
      .select("*")
      .order("order_num", { ascending: true }),
    getAiTranslationEnabled(),
  ]);

  if (rowsRes.error) {
    console.error("[admin/sale-models] fetch failed:", rowsRes.error.message);
  }

  return (
    <SaleModelsManager
      initialRows={rowsRes.data ?? []}
      locale={locale}
      aiTranslationEnabled={aiTranslationEnabled}
    />
  );
}
