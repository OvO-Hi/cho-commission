import CollabManager from "@/components/admin/collab/CollabManager";
import { getAiTranslationEnabled } from "@/lib/admin/ai-toggle";
import { getCurrentLocale } from "@/lib/i18n/locale";
import { getLive2DPricing } from "@/lib/live2d/pricing";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// 협업 작가 관리. 할인 금액(fixed) 은 언어별 3칸을 한 화면에서 입력하므로 세 언어 row 를 모두 읽는다.
// 미리보기용으로 Live2D 가격표도 세 언어 모두 읽는다 (공개 페이지와 같은 조회, 비면 KO 대체).
export default async function AdminCollabPage() {
  const supabase = createClient();
  const locale = await getCurrentLocale();

  const [rowsRes, aiTranslationEnabled, pricingKo, pricingEn, pricingJp] =
    await Promise.all([
      supabase
        .from("collab_artists")
        .select("*")
        .order("order_num", { ascending: true }),
      getAiTranslationEnabled(),
      getLive2DPricing(supabase, "ko"),
      getLive2DPricing(supabase, "en"),
      getLive2DPricing(supabase, "jp"),
    ]);

  if (rowsRes.error) {
    console.error("[admin/collab] fetch failed:", rowsRes.error.message);
  }

  return (
    <CollabManager
      initialRows={rowsRes.data ?? []}
      locale={locale}
      aiTranslationEnabled={aiTranslationEnabled}
      pricing={{ ko: pricingKo, en: pricingEn, jp: pricingJp }}
    />
  );
}
