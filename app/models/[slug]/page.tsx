import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import BackToTopButton from "@/components/BackToTopButton";
import LanguageToggle from "@/components/LanguageToggle";
import ModelGallery from "@/components/models/ModelGallery";
import ModelInquiry from "@/components/models/ModelInquiry";
import ModelStatusBadge from "@/components/models/ModelStatusBadge";
import ModelTermsSection from "@/components/models/ModelTermsSection";
import { formatPrice } from "@/lib/i18n/formatPrice";
import { getCurrentLocale } from "@/lib/i18n/locale";
import { getPageMessages } from "@/lib/i18n/page-messages";
import {
  getModelPurchaseGuide,
  getModelTerms,
  getSaleModelBySlug,
} from "@/lib/models/queries";
import { getSiteContact } from "@/lib/site-contact";
import { splitLines } from "@/lib/utils/split-lines";

export const dynamic = "force-dynamic";

type Props = { params: { slug: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await getCurrentLocale();
  const model = await getSaleModelBySlug(params.slug, locale);
  return { title: model ? `${model.name} | STUDIO CHO` : "STUDIO CHO" };
}

export default async function ModelDetailPage({ params }: Props) {
  const locale = await getCurrentLocale();
  const m = getPageMessages(locale);
  const [model, contact, guide, commonTerms] = await Promise.all([
    getSaleModelBySlug(params.slug, locale),
    getSiteContact(locale),
    getModelPurchaseGuide(locale),
    getModelTerms(locale),
  ]);
  if (!model) notFound();

  const soldOut = model.status === "sold_out";
  // 여러 줄 텍스트 → 한 줄에 한 항목.
  const files = splitLines(model.included_files);
  const elements = splitLines(model.included_elements);

  return (
    <main className="l2d-shell">
      <BackToTopButton locale={locale} />
      <div className="l2d-container">
        <div className="l2d-topbar">
          <Link href="/models" className="l2d-back">
            {m.model_back_to_list}
          </Link>
          <LanguageToggle current={locale} />
        </div>

        <div className="model-detail">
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
          />

          <div className="l2d-card model-info">
            <div className="model-info-head">
              <ModelStatusBadge
                status={model.status}
                labels={{
                  on_sale: m.model_status_on_sale,
                  sold_out: m.model_status_sold_out,
                }}
              />
              <h1 className="model-info-name">{model.name}</h1>
              <p className="l2d-pricecard-amount model-info-price">
                {formatPrice(model.price, model.language)}
              </p>
            </div>

            <section className="model-info-block">
              <h2 className="model-info-title">{m.model_description}</h2>
              <p className="model-info-text">{model.description}</p>
            </section>

            {files.length > 0 && (
              <section className="model-info-block">
                <h2 className="model-info-title">{m.model_included_files}</h2>
                <ul className="model-info-list">
                  {files.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </section>
            )}

            {elements.length > 0 && (
              <section className="model-info-block">
                <h2 className="model-info-title">
                  {m.model_included_elements}
                </h2>
                <ul className="model-info-list">
                  {elements.map((el, i) => (
                    <li key={i}>{el}</li>
                  ))}
                </ul>
              </section>
            )}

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
            />

            <Link href="/models" className="model-back-link">
              {m.model_back_to_list}
            </Link>
          </div>
        </div>

        {/* 이용 규약: 모든 모델 공통, 모델 판매 전용 데이터 (커미션 공지와 별개) */}
        <ModelTermsSection data={commonTerms} locale={locale} />
      </div>
    </main>
  );
}
