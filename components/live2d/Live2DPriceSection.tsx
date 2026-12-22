import type { ReactNode } from "react";

import CollabDiscountSummary from "@/components/collab/CollabDiscountSummary";
import CollabPriceAmount from "@/components/collab/CollabPriceAmount";
import type { CollabArtist } from "@/lib/collab/types";
import { formatPrice } from "@/lib/i18n/formatPrice";
import { getPageMessages } from "@/lib/i18n/page-messages";
import type { Live2DPricing } from "@/lib/live2d/pricing";
import type { Language } from "@/types/database";

// Live2D 페이지 "가격 안내" 섹션: 협업 할인 요약 줄 + 메인 카드들(+ 메인 타입별 추가금).
// 공개 Live2D 페이지와 어드민 협업 작가 미리보기가 같이 쓴다.
// 선택 상태는 바깥의 CollabSelectionProvider 에서 받는다.
//   wrapAmount: 메인 금액(할인 표시 포함) 을 감싸는 선택 prop (어드민 미리보기의 "가격 관리 메뉴" 안내용).
//               공개 페이지는 넘기지 않아 출력이 그대로다.

// 메인 카드 안 추가금 섹션 부제목 — 페이지 locale 기준 분기 (formatPrice 와 다름).
const ADDON_LABEL: Record<Language, string> = {
  ko: "추가금",
  en: "Add-ons",
  jp: "オプション",
};

export default function Live2DPriceSection({
  locale,
  pricing,
  collabArtists,
  pricingArtists,
  wrapAmount,
}: {
  locale: Language;
  pricing: Live2DPricing;
  collabArtists: CollabArtist[];
  pricingArtists: CollabArtist[];
  wrapAmount?: (node: ReactNode) => ReactNode;
}) {
  const pageMessages = getPageMessages(locale);
  const { mains, addonsIllust, addonsRigging } = pricing;

  return (
    <section className="l2d-section">
      <h2 className="l2d-section-title">{pageMessages.section_price}</h2>
      <CollabDiscountSummary
        artists={collabArtists}
        pricingArtists={pricingArtists}
        locale={locale}
      />
      {mains.length === 0 ? (
        <div className="l2d-card l2d-form-placeholder">
          <p>{pageMessages.price_preparing}</p>
        </div>
      ) : (
        <div className="l2d-grid-2">
          {mains.map((main) => {
            // 메인 카드의 main_type 에 맞는 추가금 묶기. 일러스트/리깅 외
            // (main_type=null 등) 의 메인 row 는 추가금 섹션 자체를 노출 안 함.
            const cardAddons =
              main.main_type === "illust"
                ? addonsIllust
                : main.main_type === "rigging"
                  ? addonsRigging
                  : [];
            // 협업 할인은 "일러스트 + 리깅"(main_type=rigging) 메인 가격에만 적용.
            const amount = (
              <CollabPriceAmount
                price={main.price}
                language={main.language}
                eligible={main.main_type === "rigging"}
                pricingArtists={pricingArtists}
                labels={{
                  original: pageMessages.collab_original_price,
                  discounted: pageMessages.collab_discounted_price,
                }}
              />
            );
            return (
              <article key={main.id} className="l2d-card l2d-pricecard">
                <h3 className="l2d-pricecard-title">{main.item_name}</h3>
                <div className="l2d-pricecard-header">
                  {wrapAmount ? wrapAmount(amount) : amount}
                  {main.description && (
                    <p className="l2d-pricecard-base">({main.description})</p>
                  )}
                </div>

                {cardAddons.length > 0 && (
                  <>
                    <hr className="l2d-pricecard-divider" />
                    <h4 className="l2d-pricecard-addon-title">
                      {ADDON_LABEL[locale]}
                    </h4>
                    <ul className="l2d-pricecard-list">
                      {cardAddons.map((addon) => (
                        <li key={addon.id} className="l2d-pricecard-item">
                          <span className="l2d-pricecard-label">
                            {addon.item_name}
                            {addon.description ? ` (${addon.description})` : ""}
                          </span>
                          <span className="l2d-pricecard-add">
                            {formatPrice(addon.price, addon.language, {
                              isAddon: true,
                              isApprox: addon.is_approx,
                            })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
