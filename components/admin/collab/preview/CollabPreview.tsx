"use client";

import { useState } from "react";

import LockedArea from "@/components/admin/models/preview-edit/LockedArea";
import InlineText from "@/components/admin/models/preview-edit/InlineText";
import PreviewShell from "@/components/admin/preview/PreviewShell";
import CollabArtistSection, {
  type CollabArtistSlots,
} from "@/components/collab/CollabArtistSection";
import CollabSelectionProvider from "@/components/collab/CollabSelectionProvider";
import Live2DPriceSection from "@/components/live2d/Live2DPriceSection";
import type { CollabArtist } from "@/lib/collab/types";
import type { Live2DPricing } from "@/lib/live2d/pricing";
import type { CollabDiscountType, Language } from "@/types/database";

import Live2DPlaceholder from "./Live2DPlaceholder";

// 어드민 스타일은 PreviewShell 이 preview-edit.css 를 불러온다 (어드민에서만 import).

// 협업 작가 관리 화면의 미리보기. 공개 Live2D 페이지의 협업 작가 코너 + 가격표를
// 지금 편집 중인 내용으로 그린다 (공개 페이지와 같은 CollabArtistSection, Live2DPriceSection).
//   - 위(작업 타입 안내) 와 아래(신청서) 는 흐린 자리 표시.
//   - 공개 상태인 작가만 순서대로 (방문자가 보는 모습). 비공개 작가 수는 안내 띠에 적는다.
//   - "선택하기" 는 미리보기 전용 상태 (CollabSelectionProvider 의 value/onChange,
//     sessionStorage 를 읽거나 쓰지 않는다). 언어를 바꿔도 선택은 유지된다.
//   - 분류, 이름, 소개, 할인 값은 그 자리에서 수정, 할인 박스에 마우스를 올리면 할인 방식 전환.
//     값은 관리 화면의 폼 상태와 같은 하나의 상태 (저장 전에는 DB 에 쓰지 않는다).
//   - 링크와 가격은 수정하지 않는다 (안내만). 링크는 눌러도 이동하지 않는다.

export type CollabTextField = "category" | "title" | "description";

const LANG_LABEL: Record<Language, string> = { ko: "KO", en: "EN", jp: "JP" };

export default function CollabPreview({
  editorLocale,
  getArtists,
  hiddenCount,
  pricing,
  warnings,
  onText,
  onValue,
  onType,
  dirty,
  busy,
  errors,
  canSave,
  onSave,
  onClose,
}: {
  editorLocale: Language;
  /** 공개 상태인 작가를 순서대로, 그 언어로 풀어서 (id 는 translation_key) */
  getArtists: (lang: Language) => CollabArtist[];
  hiddenCount: number;
  /** 언어별 실제 가격표 (공개 페이지와 같은 KO 대체 포함) */
  pricing: Record<Language, Live2DPricing>;
  /** 저장은 막지 않는 주의 (다른 언어 할인 금액이 비어 있음 등) */
  warnings: (lang: Language) => string[];
  onText: (key: string, lang: Language, field: CollabTextField, value: string) => void;
  /** percent 면 세 언어 공통, fixed 면 lang 금액 */
  onValue: (key: string, lang: Language, value: number) => void;
  onType: (key: string, type: CollabDiscountType) => void;
  dirty: boolean;
  busy: boolean;
  errors: string[];
  canSave: boolean;
  onSave: () => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);

  function slotsFor(lang: Language): CollabArtistSlots {
    return {
      category: (a) => (
        <InlineText
          value={a.category}
          placeholder="분류"
          label="분류"
          onCommit={(v) => onText(a.id, lang, "category", v.trim())}
        />
      ),
      title: (a) => (
        <InlineText
          value={a.title}
          placeholder="작가 이름"
          label="작가 이름"
          onCommit={(v) => onText(a.id, lang, "title", v.trim())}
        />
      ),
      description: (a) => (
        <InlineText
          value={a.description}
          placeholder="소개"
          label="소개"
          kind="multiline"
          block
          onCommit={(v) => onText(a.id, lang, "description", v.trim())}
        />
      ),
      discountValue: (a, node) => (
        <InlineText
          value={String(a.discount_value)}
          display={node}
          placeholder="0"
          label={a.discount_type === "percent" ? "할인율 (%)" : `할인 금액 (${LANG_LABEL[lang]})`}
          kind="number"
          onCommit={(raw) => {
            const n = raw === "" ? 0 : Number(raw);
            if (!Number.isFinite(n)) return;
            // percent 는 0부터 100 까지 (넘으면 100).
            const v = a.discount_type === "percent" ? Math.min(100, Math.max(0, n)) : Math.max(0, n);
            onValue(a.id, lang, v);
          }}
        />
      ),
      discount: (a, node) => (
        <div className="mpe-discount">
          {node}
          <div className="mpe-discount-switch" role="group" aria-label="할인 방식">
            {(
              [
                ["percent", "% 할인"],
                ["fixed", "금액 할인"],
              ] as const
            ).map(([type, text]) => (
              <button
                key={type}
                type="button"
                aria-pressed={a.discount_type === type}
                onClick={() => onType(a.id, type)}
              >
                {text}
              </button>
            ))}
          </div>
        </div>
      ),
      link: (_a, node) => (
        <div className="mpe-collab-link">
          <LockedArea message="링크는 편집 화면에서 수정할 수 있습니다." compact>
            {node}
          </LockedArea>
        </div>
      ),
    };
  }

  return (
    <PreviewShell
      label="협업 작가 미리보기"
      initialLang={editorLocale}
      editHint="글자와 할인 값을 눌러 바로 수정할 수 있습니다. 할인 박스에 마우스를 올리면 할인 방식을 바꿀 수 있습니다."
      note={({ lang }) => {
        const lines: string[] = [];
        if (hiddenCount > 0) {
          lines.push(`비공개 작가 ${hiddenCount}명은 미리보기에 표시되지 않습니다.`);
        }
        if (lang !== editorLocale) {
          lines.push(
            `지금 ${LANG_LABEL[lang]} 글과 금액을 수정합니다. 편집 화면에는 ${LANG_LABEL[editorLocale]} 글이 표시됩니다.`,
          );
        }
        const warn = warnings(lang);
        if (lines.length === 0 && warn.length === 0) return null;
        return (
          <>
            {lines.map((t) => (
              <span key={t} className="mpe-band-line">
                {t}
              </span>
            ))}
            {warn.map((t) => (
              <span key={t} className="mpe-band-warn">
                {t}
              </span>
            ))}
          </>
        );
      }}
      dirty={dirty}
      busy={busy}
      errors={errors}
      canSave={canSave}
      onSave={onSave}
      onClose={onClose}
    >
      {({ lang, showMarks }) => {
        const artists = getArtists(lang);
        const langPricing = pricing[lang];
        // 할인 금액은 가격 row 와 같은 언어 값으로 계산 (공개 페이지와 같은 규칙, 통화가 섞이지 않게).
        const priceLanguage = langPricing.mains[0]?.language ?? lang;
        const pricingArtists = priceLanguage === lang ? artists : getArtists(priceLanguage);
        return (
          <main className="l2d-shell">
            <div className="l2d-container">
              <Live2DPlaceholder part="above" />
              <CollabSelectionProvider
                validIds={artists.map((a) => a.id)}
                value={selected}
                onChange={setSelected}
              >
                {artists.length > 0 && (
                  <CollabArtistSection
                    artists={artists}
                    locale={lang}
                    slots={showMarks ? slotsFor(lang) : undefined}
                  />
                )}
                <Live2DPriceSection
                  locale={lang}
                  pricing={langPricing}
                  collabArtists={artists}
                  pricingArtists={pricingArtists}
                  wrapAmount={
                    showMarks
                      ? (node) => (
                          <LockedArea message="가격은 가격 관리 메뉴에서 수정할 수 있습니다." compact>
                            {node}
                          </LockedArea>
                        )
                      : undefined
                  }
                />
              </CollabSelectionProvider>
              <Live2DPlaceholder part="below" />
            </div>
          </main>
        );
      }}
    </PreviewShell>
  );
}
