"use client";

import { useId } from "react";

import PreviewShell from "@/components/admin/preview/PreviewShell";
import { ModelInquiryModal, type ModelInquiryModalSlots } from "@/components/models/ModelInquiry";
import { getPageMessages } from "@/lib/i18n/page-messages";
import { MODEL_GUIDE_FIXED } from "@/lib/models/guide";
import type { ModelPurchaseGuide } from "@/lib/models/types";
import type { SiteContact } from "@/lib/site-contact";
import type { Language } from "@/types/database";

import { LANG_LABEL } from "../model-groups";
import DetailPlaceholder from "./DetailPlaceholder";
import InlineText from "./InlineText";
import LockedArea from "./LockedArea";

import "./preview-edit.css";

// 구매 안내 문구 관리 화면의 미리보기. 모델 상세에서 "구매 문의" 를 눌러 모달이 열린 모습을
// 공개 페이지와 같은 모달 마크업(ModelInquiryModal) 으로, 지금 편집 중인 문구로 그린다.
//   - 제목, 본문 1, 본문 2, 맺음말은 눌러서 바로 수정 (관리 화면의 입력칸과 같은 상태).
//     미리보기 언어를 바꾸면 그 언어의 문구를 고친다.
//   - 연락처(X, 메일) 는 사이트 설정의 실제 값이고, 여기서는 안내만 한다.
//   - 모달 뒤에는 모델 상세 자리를 흐리게 그린다. 배경은 fixed 로 문서 높이에 넣지 않아
//     미리보기 틀이 기본 높이(PC 800px, 폰 720px) 로 머물고 모달이 그 화면 가운데 보인다.

export type GuideText = { title: string; body1: string; body2: string; closing: string };

export default function GuidePreview({
  editorLocale,
  getText,
  onChange,
  contacts,
  dirty,
  busy,
  canSave,
  onSave,
  onClose,
}: {
  editorLocale: Language;
  getText: (lang: Language) => GuideText;
  onChange: (lang: Language, patch: Partial<GuideText>) => void;
  contacts: Record<Language, SiteContact>;
  dirty: boolean;
  busy: boolean;
  canSave: boolean;
  onSave: () => void;
  onClose: () => void;
}) {
  const titleId = useId();

  return (
    <PreviewShell
      label="구매 안내 문구 미리보기"
      initialLang={editorLocale}
      note={({ lang }) =>
        lang !== editorLocale
          ? `지금 ${LANG_LABEL[lang]} 문구를 수정합니다. 편집 화면에는 ${LANG_LABEL[editorLocale]} 문구가 표시됩니다.`
          : null
      }
      dirty={dirty}
      busy={busy}
      canSave={canSave}
      onSave={onSave}
      onClose={onClose}
    >
      {({ lang, showMarks }) => {
        const m = getPageMessages(lang);
        const text = getText(lang);
        // 공개 페이지와 같은 모양: 앞뒤 공백을 빼고, 빈 본문은 빠진다 (lib/models/queries).
        const guide: ModelPurchaseGuide = {
          title: text.title.trim(),
          paragraphs: [text.body1.trim(), text.body2.trim()].filter((p) => p !== ""),
          closing: text.closing.trim(),
          ...MODEL_GUIDE_FIXED,
        };
        const slots: ModelInquiryModalSlots | undefined = showMarks
          ? {
              title: (
                <InlineText
                  value={text.title}
                  placeholder={m.model_inquiry}
                  label="제목"
                  onCommit={(v) => onChange(lang, { title: v })}
                />
              ),
              paragraphs: (
                <>
                  {(["body1", "body2"] as const).map((key, i) => (
                    <p key={key} className="model-modal-body">
                      <InlineText
                        kind="multiline"
                        block
                        value={text[key]}
                        placeholder={`본문 ${i + 1} 입력 (비우면 표시되지 않습니다)`}
                        label={`본문 ${i + 1}`}
                        onCommit={(v) => onChange(lang, { [key]: v })}
                      />
                    </p>
                  ))}
                </>
              ),
              closing: (
                <InlineText
                  value={text.closing}
                  placeholder="맺음말 입력"
                  label="맺음말"
                  onCommit={(v) => onChange(lang, { closing: v })}
                />
              ),
              wrapContacts: (node) => (
                <LockedArea compact message="연락처는 사이트 설정에서 수정할 수 있습니다.">
                  {node}
                </LockedArea>
              ),
            }
          : undefined;

        return (
          <>
            <main className="l2d-shell mpe-guide-stage">
              <div className="l2d-container">
                <DetailPlaceholder caption="모델 상세 (예시)" />
              </div>
            </main>
            <ModelInquiryModal
              guide={guide}
              contact={contacts[lang]}
              labels={{
                button: m.model_inquiry,
                close: m.modal_close,
                copyHint: m.model_copy_hint,
                copied: m.model_copied,
              }}
              titleId={titleId}
              // 미리보기라 닫기와 바깥 클릭은 동작하지 않는다.
              onClose={() => {}}
              slots={slots}
            />
          </>
        );
      }}
    </PreviewShell>
  );
}
