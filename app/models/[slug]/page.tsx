import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import BackToTopButton from "@/components/BackToTopButton";
import LanguageToggle from "@/components/LanguageToggle";
import ModelGallery from "@/components/models/ModelGallery";
import ModelInquiry from "@/components/models/ModelInquiry";
import ModelStatusBadge from "@/components/models/ModelStatusBadge";
import ModelTerms from "@/components/models/ModelTerms";
import { formatPrice } from "@/lib/i18n/formatPrice";
import { getCurrentLocale } from "@/lib/i18n/locale";
import { getPageMessages } from "@/lib/i18n/page-messages";
import { getSaleModelBySlug } from "@/lib/mock/sale-models";
import { getSiteContact } from "@/lib/site-contact";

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
  const [model, contact] = await Promise.all([
    getSaleModelBySlug(params.slug, locale),
    getSiteContact(locale),
  ]);
  if (!model) notFound();

  const soldOut = model.status === "sold_out";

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
            images={model.images}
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

            {model.included_files.length > 0 && (
              <section className="model-info-block">
                <h2 className="model-info-title">{m.model_included_files}</h2>
                <ul className="model-info-list">
                  {model.included_files.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </section>
            )}

            {model.included_elements.length > 0 && (
              <section className="model-info-block">
                <h2 className="model-info-title">
                  {m.model_included_elements}
                </h2>
                <ul className="model-info-list">
                  {model.included_elements.map((el) => (
                    <li key={el}>{el}</li>
                  ))}
                </ul>
              </section>
            )}

            {model.terms && (
              <ModelTerms
                terms={model.terms}
                labels={{
                  title: m.model_terms,
                  expand: m.model_terms_expand,
                  collapse: m.model_terms_collapse,
                }}
              />
            )}

            <ModelInquiry
              modelName={model.name}
              soldOut={soldOut}
              contact={contact}
              labels={{
                button: m.model_inquiry,
                body: m.model_inquiry_body,
                soldOutNote: m.model_sold_out_note,
                close: m.modal_close,
              }}
            />

            <Link href="/models" className="model-back-link">
              {m.model_back_to_list}
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
