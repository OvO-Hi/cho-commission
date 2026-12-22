import type { Metadata } from "next";
import { notFound } from "next/navigation";

import BackToTopButton from "@/components/BackToTopButton";
import ModelDetailView from "@/components/models/ModelDetailView";
import { getCurrentLocale } from "@/lib/i18n/locale";
import {
  getModelPurchaseGuide,
  getModelTerms,
  getSaleModelBySlug,
} from "@/lib/models/queries";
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
  const [model, contact, guide, terms] = await Promise.all([
    getSaleModelBySlug(params.slug, locale),
    getSiteContact(locale),
    getModelPurchaseGuide(locale),
    getModelTerms(locale),
  ]);
  if (!model) notFound();

  // 본문은 어드민 미리보기와 같은 컴포넌트 (components/models/ModelDetailView).
  return (
    <main className="l2d-shell">
      <BackToTopButton locale={locale} />
      <ModelDetailView
        model={model}
        locale={locale}
        contact={contact}
        guide={guide}
        terms={terms}
      />
    </main>
  );
}
