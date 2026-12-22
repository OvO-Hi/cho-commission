"use client";

import { useEffect, useRef } from "react";

import PreviewShell from "@/components/admin/preview/PreviewShell";
import ModelCard from "@/components/models/ModelCard";
import ModelDetailView from "@/components/models/ModelDetailView";
import type { ModelTermsData } from "@/lib/models/queries";
import type { ModelPurchaseGuide, SaleModel } from "@/lib/models/types";
import type { SiteContact } from "@/lib/site-contact";
import type { Language } from "@/types/database";

import { LANG_LABEL } from "./model-groups";
import { buildEditSlots } from "./preview-edit/edit-slots";
import type { PreviewEditApi } from "./preview-edit/types";

// 모델 등록/수정 화면의 미리보기. 저장이나 공개 처리 없이, 지금 입력 중인 값으로 공개 상세 페이지를 그린다.
//   - 틀(안내 띠, 언어와 폭 전환, 수정 표시 숨기기, 저장) 은 공통 PreviewShell.
//   - 공개 상세와 같은 컴포넌트(ModelDetailView: 갤러리, 정보, 구매 문의 버튼, 이용 규약) 를 iframe 에 그린다.
//   - 글자를 눌러 그 자리에서 고칠 수 있다 (preview-edit). 고친 값은 편집 화면과 같은 상태라
//     편집으로 돌아가면 입력칸에 그대로 있고, 저장 전까지는 DB 에 들어가지 않는다. 띠의 저장 버튼으로 바로 저장.
//   - 미리보기 언어를 바꾸면 그 언어의 글과 가격을 고친다.
//   - 아직 업로드하지 않은 이미지는 브라우저 안의 blob: 주소로 보여준다 (버킷에 아무것도 올리지 않음).
//   - 옆에 목록 카드(썸네일 크롭) 를 작게 보여준다.
//   - 이용 규약, 구매 안내 문구, 연락처는 지금 저장돼 있는 값.

export type ModelPreviewContext = {
  contact: SiteContact;
  guide: ModelPurchaseGuide;
  terms: ModelTermsData;
};

export default function ModelPreview({
  initialLocale,
  editorLocale,
  getModel,
  contexts,
  edit,
  isNew,
  dirty,
  busy,
  busyLabel,
  canSave,
  errors,
  onSave,
  onGoToImages,
  onClose,
}: {
  initialLocale: Language;
  /** 편집 화면이 보여주는 언어 탭 */
  editorLocale: Language;
  getModel: (lang: Language) => SaleModel;
  contexts: Record<Language, ModelPreviewContext>;
  edit: PreviewEditApi;
  isNew: boolean;
  dirty: boolean;
  busy: boolean;
  busyLabel: string;
  canSave: boolean;
  /** 저장을 막은 입력 오류 */
  errors: string[];
  onSave: () => void;
  onGoToImages: () => void;
  onClose: () => void;
}) {
  return (
    <PreviewShell
      label="모델 상세 미리보기"
      initialLang={initialLocale}
      note={({ lang }) =>
        lang !== editorLocale
          ? `지금 ${LANG_LABEL[lang]} 내용을 수정합니다. 편집 화면에는 ${LANG_LABEL[editorLocale]} 내용이 표시됩니다.`
          : null
      }
      dirty={dirty}
      busy={busy}
      busyLabel={busyLabel}
      savedText={isNew ? "새 모델은 아직 저장 전입니다." : "저장된 내용과 같습니다."}
      errors={errors}
      canSave={canSave}
      saveLabel={isNew ? "등록" : "저장"}
      onSave={onSave}
      onClose={onClose}
      side={({ lang }) => <CardSide model={getModel(lang)} lang={lang} />}
    >
      {({ lang, showMarks }) => {
        const model = getModel(lang);
        const ctx = contexts[lang];
        return (
          <main className="l2d-shell">
            <ModelDetailView
              model={model}
              locale={lang}
              contact={ctx.contact}
              guide={ctx.guide}
              terms={ctx.terms}
              slots={
                showMarks
                  ? buildEditSlots({
                      lang,
                      api: edit,
                      hasMedia:
                        model.images.length > 0 || !!model.thumbnail || !!model.youtube_url,
                      onGoToImages,
                    })
                  : undefined
              }
            />
          </main>
        );
      }}
    </PreviewShell>
  );
}

function CardSide({ model, lang }: { model: SaleModel; lang: Language }) {
  // 목록 카드는 링크라 미리보기에서 눌리지 않게 inert (React 18 타입에 inert prop 이 없어 속성으로 넣는다).
  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    cardRef.current?.setAttribute("inert", "");
  }, []);
  return (
    <aside className="admin-model-preview-side" aria-label="목록 카드">
      <h3 className="admin-model-preview-side-title">목록 카드</h3>
      <p className="admin-settings-hint">썸네일은 정사각형으로 잘려 표시됩니다.</p>
      <div ref={cardRef} className="admin-model-preview-card">
        <div className="l2d-shell admin-model-preview-card-bg">
          <ModelCard model={model} locale={lang} />
        </div>
      </div>
    </aside>
  );
}
