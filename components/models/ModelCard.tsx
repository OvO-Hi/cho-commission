import Link from "next/link";

import ModelStatusBadge from "@/components/models/ModelStatusBadge";
import { formatPrice } from "@/lib/i18n/formatPrice";
import { getPageMessages } from "@/lib/i18n/page-messages";
import type { SaleModel } from "@/lib/models/types";
import type { Language } from "@/types/database";

// 모델 목록(/models) 카드. 어드민 모델 편집 미리보기에서도 같은 카드를 그린다.
export default function ModelCard({
  model,
  locale,
}: {
  model: SaleModel;
  locale: Language;
}) {
  const m = getPageMessages(locale);
  const thumb = model.thumbnail ?? model.images[0];
  return (
    <Link
      href={`/models/${model.slug}`}
      className={`model-card${model.status === "sold_out" ? " is-sold-out" : ""}`}
    >
      <div className="model-thumb">
        {/* 썸네일이 없으면 첫 상세 이미지, 둘 다 없으면 빈 칸(배경만). */}
        {thumb && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="" loading="lazy" className="model-thumb-img" />
        )}
        <ModelStatusBadge
          status={model.status}
          labels={{
            on_sale: m.model_status_on_sale,
            sold_out: m.model_status_sold_out,
          }}
          className="model-thumb-badge"
        />
      </div>
      <div className="model-card-body">
        <h2 className="model-card-name">{model.name}</h2>
        <p className="model-card-price">{formatPrice(model.price, model.language)}</p>
      </div>
    </Link>
  );
}
