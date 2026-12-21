import Link from "next/link";
import type { ReactNode } from "react";

import LanguageToggle from "@/components/LanguageToggle";
import ModelGallery from "@/components/models/ModelGallery";
import ModelInquiry from "@/components/models/ModelInquiry";
import ModelStatusBadge from "@/components/models/ModelStatusBadge";
import ModelTermsSection from "@/components/models/ModelTermsSection";
import { formatPrice } from "@/lib/i18n/formatPrice";
import { getPageMessages } from "@/lib/i18n/page-messages";
import type { ModelTermsData } from "@/lib/models/queries";
import type { ModelPurchaseGuide, SaleModel } from "@/lib/models/types";
import type { SiteContact } from "@/lib/site-contact";
import { splitLines } from "@/lib/utils/split-lines";
import type { Language } from "@/types/database";

// 모델 상세 본문 (상단 줄, 갤러리 | 정보 2열, 이용 규약).
// 공개 상세 페이지(app/models/[slug]) 와 어드민 모델 편집의 미리보기가 같은 화면을 그리도록 분리했다.
// 서버 전용 import 가 없어 서버 컴포넌트와 클라이언트 컴포넌트 양쪽에서 쓸 수 있다.
//
// slots: 어드민 미리보기의 바로 수정 기능만 쓰는 자리. 공개 페이지는 넘기지 않아 출력이 그대로다.
// 편집 코드와 스타일은 넘기는 쪽(components/admin/models/preview-edit) 에만 있고 여기서는 타입만 받는다.
export type ModelDetailSlotArea = "topbar" | "gallery" | "inquiry" | "backLink" | "terms";

export type ModelDetailSlots = {
  /** 아래 값은 기본 표시를 대신한다 (제목, 가격 등 감싸는 태그는 그대로) */
  status?: ReactNode;
  name?: ReactNode;
  price?: ReactNode;
  description?: ReactNode;
  /** 목록(ul) 자리를 대신한다. 넘기면 항목이 없어도 구역을 보여준다 */
  files?: ReactNode;
  elements?: ReactNode;
  /** 영역 전체를 감싼다 (수정할 수 없는 영역 안내 등) */
  wrap?: Partial<Record<ModelDetailSlotArea, (node: ReactNode) => ReactNode>>;
};

export default function ModelDetailView({
  model,
  locale,
  contact,
  guide,
  terms,
  slots,
}: {
  model: SaleModel;
  locale: Language;
  contact: SiteContact;
  guide: ModelPurchaseGuide;
  terms: ModelTermsData;
  slots?: ModelDetailSlots;
}) {
  const m = getPageMessages(locale);
  const wrap = (area: ModelDetailSlotArea, node: ReactNode) => {
    const fn = slots?.wrap?.[area];
    return fn ? fn(node) : node;
  };
  const soldOut = model.status === "sold_out";
  // 여러 줄 텍스트 → 한 줄에 한 항목.
  const files = splitLines(model.included_files);
  const elements = splitLines(model.included_elements);

  return (
    <div className="l2d-container">
      {wrap(
        "topbar",
        <div className="l2d-topbar">
          <Link href="/models" className="l2d-back">
            {m.model_back_to_list}
          </Link>
          <LanguageToggle current={locale} />
        </div>,
      )}

      <div className="model-detail">
        {wrap(
          "gallery",
          <ModelGallery
            name={model.name}
            // 상세 이미지가 없으면 썸네일 한 장이라도 보여준다.
            images={
              model.images.length > 0
                ? model.images
                : model.thumbnail
                  ? [model.thumbnail]
                  : []
            }
            youtubeUrl={model.youtube_url}
            locale={locale}
          />,
        )}

        <div className="l2d-card model-info">
          <div className="model-info-head">
            {slots?.status ?? (
              <ModelStatusBadge
                status={model.status}
                labels={{
                  on_sale: m.model_status_on_sale,
                  sold_out: m.model_status_sold_out,
                }}
              />
            )}
            <h1 className="model-info-name">{slots?.name ?? model.name}</h1>
            <p className="l2d-pricecard-amount model-info-price">
              {slots?.price ?? formatPrice(model.price, model.language)}
            </p>
          </div>

          <section className="model-info-block">
            <h2 className="model-info-title">{m.model_description}</h2>
            <p className="model-info-text">
              {slots?.description ?? model.description}
            </p>
          </section>

          {(files.length > 0 || slots?.files) && (
            <section className="model-info-block">
              <h2 className="model-info-title">{m.model_included_files}</h2>
              {slots?.files ?? (
                <ul className="model-info-list">
                  {files.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {(elements.length > 0 || slots?.elements) && (
            <section className="model-info-block">
              <h2 className="model-info-title">{m.model_included_elements}</h2>
              {slots?.elements ?? (
                <ul className="model-info-list">
                  {elements.map((el, i) => (
                    <li key={i}>{el}</li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {wrap(
            "inquiry",
            <ModelInquiry
              soldOut={soldOut}
              contact={contact}
              guide={guide}
              labels={{
                button: m.model_inquiry,
                soldOutNote: m.model_sold_out_note,
                close: m.modal_close,
                copyHint: m.model_copy_hint,
                copied: m.model_copied,
              }}
            />,
          )}

          {wrap(
            "backLink",
            <Link href="/models" className="model-back-link">
              {m.model_back_to_list}
            </Link>,
          )}
        </div>
      </div>

      {/* 이용 규약: 모든 모델 공통, 모델 판매 전용 데이터 (커미션 공지와 별개) */}
      {wrap("terms", <ModelTermsSection data={terms} locale={locale} />)}
    </div>
  );
}
