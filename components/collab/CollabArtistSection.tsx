"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";

import { formatPrice } from "@/lib/i18n/formatPrice";
import { getPageMessages } from "@/lib/i18n/page-messages";
import type { CollabArtist } from "@/lib/collab/types";
import type { Language } from "@/types/database";

import { useCollabSelection } from "./CollabSelectionProvider";

// Live2D 페이지 "협업 작가" 섹션. 카드 전체가 아니라 우상단 체크 버튼으로만 선택해
// 카드 안의 "작가님 보러가기" 링크 클릭과 겹치지 않게 했다.
//
// slots: 어드민 협업 작가 미리보기가 글자 자리만 바꿔 끼우는 선택 prop.
// 공개 페이지는 넘기지 않아 출력이 그대로다. 각 함수는 원래 그릴 내용(node) 을 받는다.
export type CollabArtistSlots = {
  category?: (artist: CollabArtist, node: ReactNode) => ReactNode;
  title?: (artist: CollabArtist, node: ReactNode) => ReactNode;
  description?: (artist: CollabArtist, node: ReactNode) => ReactNode;
  /** 할인 값 글자 ("10%", "₩100,000") */
  discountValue?: (artist: CollabArtist, node: ReactNode) => ReactNode;
  /** 할인 박스 전체 */
  discount?: (artist: CollabArtist, node: ReactNode) => ReactNode;
  /** "작가님 보러가기" 링크 */
  link?: (artist: CollabArtist, node: ReactNode) => ReactNode;
};

function slot(
  fn: ((artist: CollabArtist, node: ReactNode) => ReactNode) | undefined,
  artist: CollabArtist,
  node: ReactNode,
): ReactNode {
  return fn ? fn(artist, node) : node;
}

export default function CollabArtistSection({
  artists,
  locale,
  slots,
}: {
  artists: CollabArtist[];
  locale: Language;
  slots?: CollabArtistSlots;
}) {
  const m = getPageMessages(locale);
  const { isSelected, toggle } = useCollabSelection();

  return (
    <section className="l2d-section" aria-labelledby="collab-section-title">
      <div className="collab-heading">
        <h2 id="collab-section-title" className="l2d-section-title">
          {m.collab_section_title}
        </h2>
        <p className="collab-sub">{m.collab_section_sub}</p>
      </div>

      <div className="l2d-grid-2">
        {artists.map((artist) => {
          const selected = isSelected(artist.id);
          const discountText =
            artist.discount_type === "percent"
              ? `${artist.discount_value}%`
              : formatPrice(artist.discount_value, artist.language);
          return (
            <article
              key={artist.id}
              className={`l2d-card collab-card${selected ? " is-selected" : ""}`}
            >
              <div className="collab-card-top">
                <span className="collab-category">
                  {slot(slots?.category, artist, artist.category)}
                </span>
                <button
                  type="button"
                  className={`collab-check${selected ? " is-selected" : ""}`}
                  aria-pressed={selected}
                  onClick={() => toggle(artist.id)}
                >
                  <span className="collab-check-box" aria-hidden="true">
                    {selected && <Check size={14} strokeWidth={3} />}
                  </span>
                  {/* 버튼 글자만으로는 어느 작가인지 모호해 스크린리더용으로 이름을 앞에 붙인다. */}
                  <span className="sr-only">{artist.title} </span>
                  <span>{m.collab_select}</span>
                </button>
              </div>

              <h3 className="collab-title">
                {slot(slots?.title, artist, artist.title)}
              </h3>
              <p className="collab-desc">
                {slot(slots?.description, artist, artist.description)}
              </p>

              {slot(
                slots?.discount,
                artist,
                <div className="collab-discount">
                  <span className="collab-discount-label">
                    {m.collab_discount_label}
                  </span>
                  <span className="collab-discount-value">
                    {slot(slots?.discountValue, artist, discountText)}
                  </span>
                </div>,
              )}

              {slot(
                slots?.link,
                artist,
                <a
                  href={artist.link_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="collab-link"
                >
                  {m.collab_view_artist}
                </a>,
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
