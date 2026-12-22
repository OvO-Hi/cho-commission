"use client";

import PreviewShell from "@/components/admin/preview/PreviewShell";
import ModelTermsSection, { type ModelTermsSlots } from "@/components/models/ModelTermsSection";
import type { ModelTermsData } from "@/lib/models/queries";
import type { Language } from "@/types/database";

import { LANG_LABEL } from "../model-groups";
import DetailPlaceholder from "./DetailPlaceholder";
import LockedArea from "./LockedArea";

import "./preview-edit.css";

// 이용 규약 관리 화면의 미리보기. 모델 상세 하단 이용 규약 블록(공개 상세와 같은 ModelTermsSection) 을
// 지금 편집 중인 내용으로 그리고, 위에 모델 정보 자리를 흐리게 그려 상세 페이지 안의 위치를 보여준다.
//   - 저작권 범위 표의 O X 는 눌러서 바로 바꾼다 (관리 화면의 표와 같은 상태, 저장 버튼으로 저장).
//   - 공지 목록은 리치 텍스트라 보기만 한다 (마우스를 올리면 편집 화면 안내).
//   - 공지 목록은 편집 화면 언어만 편집 중인 내용이고, 다른 언어는 저장된 내용 (없으면 KO, 공개 페이지와 같은 대체).

export default function TermsPreview({
  editorLocale,
  getData,
  onToggleCell,
  dirty,
  busy,
  canSave,
  onSave,
  onClose,
}: {
  editorLocale: Language;
  getData: (lang: Language) => ModelTermsData;
  onToggleCell: (ruleId: number, columnId: number, next: boolean) => void;
  dirty: boolean;
  busy: boolean;
  canSave: boolean;
  onSave: () => void;
  onClose: () => void;
}) {
  const slots: ModelTermsSlots = {
    wrapNotice: (node) => (
      <LockedArea message="공지사항은 편집 화면에서 수정할 수 있습니다.">{node}</LockedArea>
    ),
    renderCell: ({ ruleId, columnId, allowed, mark }) => (
      <button
        type="button"
        className="mpe-cell"
        title="눌러서 O 와 X 를 바꿉니다"
        aria-label={`${allowed ? "O" : "X"}. 눌러서 바꿉니다`}
        onClick={() => onToggleCell(ruleId, columnId, !allowed)}
      >
        {mark}
      </button>
    ),
  };

  return (
    <PreviewShell
      label="이용 규약 미리보기"
      initialLang={editorLocale}
      editHint="저작권 범위 표의 O X 를 눌러 바로 바꿀 수 있습니다."
      note={({ lang }) =>
        lang !== editorLocale
          ? `공지사항은 저장된 ${LANG_LABEL[lang]} 내용입니다. 편집 중인 공지사항은 ${LANG_LABEL[editorLocale]} 입니다. 표의 O X 는 모든 언어에 공통입니다.`
          : null
      }
      dirty={dirty}
      busy={busy}
      canSave={canSave}
      onSave={onSave}
      onClose={onClose}
    >
      {({ lang, showMarks }) => (
        <main className="l2d-shell">
          <div className="l2d-container">
            <DetailPlaceholder caption="모델 정보 자리 (예시)" />
            <ModelTermsSection
              data={getData(lang)}
              locale={lang}
              slots={showMarks ? slots : undefined}
            />
          </div>
        </main>
      )}
    </PreviewShell>
  );
}
