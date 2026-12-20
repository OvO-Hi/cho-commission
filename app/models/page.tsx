import type { Metadata } from "next";
import Link from "next/link";

import BackToTopButton from "@/components/BackToTopButton";
import LanguageToggle from "@/components/LanguageToggle";
import ModelStatusBadge from "@/components/models/ModelStatusBadge";
import ScrollReveal from "@/components/ScrollReveal";
import { formatPrice } from "@/lib/i18n/formatPrice";
import { getCurrentLocale } from "@/lib/i18n/locale";
import { getPageMessages } from "@/lib/i18n/page-messages";
import { getSaleModels } from "@/lib/models/queries";

// locale 쿠키를 읽어야 하고 2단계에서 DB 로 바뀌므로 다른 사용자 페이지와 같이 동적 렌더.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getCurrentLocale();
  return { title: `${getPageMessages(locale).models_title} | STUDIO CHO` };
}

export default async function ModelsPage() {
  const locale = await getCurrentLocale();
  const m = getPageMessages(locale);
  const models = await getSaleModels(locale);
  const statusLabels = {
    on_sale: m.model_status_on_sale,
    sold_out: m.model_status_sold_out,
  };

  return (
    <main className="l2d-shell">
      <BackToTopButton locale={locale} />
      <div className="l2d-container">
        <div className="l2d-topbar">
          <Link href="/" className="l2d-back" aria-label={m.back_to_main_aria}>
            {m.back_to_main}
          </Link>
          <LanguageToggle current={locale} />
        </div>

        <header className="l2d-hero">
          <h1 className="l2d-hero-title">{m.models_title}</h1>
          <p className="l2d-hero-sub">{m.models_subtitle}</p>
        </header>

        <ScrollReveal>
          {models.length === 0 ? (
            <div className="l2d-card l2d-form-placeholder">
              <p>{m.models_empty}</p>
            </div>
          ) : (
            <ul className="model-grid">
              {models.map((model) => (
                <li key={model.id}>
                  <Link
                    href={`/models/${model.slug}`}
                    className={`model-card${model.status === "sold_out" ? " is-sold-out" : ""}`}
                  >
                    <div className="model-thumb">
                      {/* 썸네일이 없으면 첫 상세 이미지, 둘 다 없으면 빈 칸(배경만). */}
                      {(model.thumbnail ?? model.images[0]) && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={model.thumbnail ?? model.images[0]}
                          alt=""
                          loading="lazy"
                          className="model-thumb-img"
                        />
                      )}
                      <ModelStatusBadge
                        status={model.status}
                        labels={statusLabels}
                        className="model-thumb-badge"
                      />
                    </div>
                    <div className="model-card-body">
                      <h2 className="model-card-name">{model.name}</h2>
                      <p className="model-card-price">
                        {formatPrice(model.price, model.language)}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </ScrollReveal>
      </div>
    </main>
  );
}
