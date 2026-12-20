"use client";

import { useEffect, useRef, useState } from "react";

import { DesktopFrame, PhoneFrame } from "@/components/admin/preview/PreviewFrames";
import Segment from "@/components/admin/Segment";
import ModelCard from "@/components/models/ModelCard";
import ModelDetailView from "@/components/models/ModelDetailView";
import type { ModelTermsData } from "@/lib/models/queries";
import type { ModelPurchaseGuide, SaleModel } from "@/lib/models/types";
import type { SiteContact } from "@/lib/site-contact";
import type { Language } from "@/types/database";

import { LANGS, LANG_LABEL } from "./model-groups";

// 모델 등록/수정 화면의 미리보기. 저장이나 공개 처리 없이, 지금 입력 중인 값으로 공개 상세 페이지를 그린다.
//   - 공개 상세와 같은 컴포넌트(ModelDetailView: 갤러리, 정보, 구매 문의 버튼, 이용 규약) 를 iframe 에 그린다.
//   - 아직 업로드하지 않은 이미지는 브라우저 안의 blob: 주소로 보여준다 (버킷에 아무것도 올리지 않음).
//   - 언어(KO/EN/JP) 와 폭(PC/모바일) 을 바꿔 볼 수 있고, 옆에 목록 카드(썸네일 크롭) 를 작게 보여준다.
//   - 이용 규약, 구매 안내 문구, 연락처는 지금 저장돼 있는 값.

export type ModelPreviewContext = {
  contact: SiteContact;
  guide: ModelPurchaseGuide;
  terms: ModelTermsData;
};

type Width = "pc" | "mobile";

export default function ModelPreview({
  initialLocale,
  getModel,
  contexts,
  onClose,
}: {
  initialLocale: Language;
  getModel: (lang: Language) => SaleModel;
  contexts: Record<Language, ModelPreviewContext>;
  onClose: () => void;
}) {
  const [lang, setLang] = useState<Language>(initialLocale);
  const [width, setWidth] = useState<Width>("pc");
  const backRef = useRef<HTMLButtonElement>(null);
  // 목록 카드는 링크라 미리보기에서 눌리지 않게 inert (React 18 타입에 inert prop 이 없어 속성으로 넣는다).
  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    cardRef.current?.setAttribute("inert", "");
  }, []);
  const model = getModel(lang);
  const ctx = contexts[lang];

  // 열리면 돌아가기 버튼에 포커스, Esc 로 닫기, 뒤 화면 스크롤 잠금. (onClose 는 매 렌더 새 함수라 ref 로)
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    backRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const page = (
    <main className="l2d-shell">
      <ModelDetailView
        model={model}
        locale={lang}
        contact={ctx.contact}
        guide={ctx.guide}
        terms={ctx.terms}
      />
    </main>
  );

  return (
    <div
      className="admin-model-preview"
      role="dialog"
      aria-modal="true"
      aria-label="모델 상세 미리보기"
    >
      <div className="admin-model-preview-bar">
        <p className="admin-model-preview-notice" role="status">
          미리보기 중 - 아직 저장되지 않았습니다
        </p>
        <div className="admin-model-preview-controls">
          <Segment
            label="미리보기 언어"
            value={lang}
            options={LANGS.map((l) => ({ value: l, label: LANG_LABEL[l] }))}
            onChange={setLang}
          />
          <Segment
            label="미리보기 폭"
            value={width}
            options={[
              { value: "pc", label: "PC" },
              { value: "mobile", label: "모바일" },
            ]}
            onChange={setWidth}
          />
          <button
            ref={backRef}
            type="button"
            className="admin-action-btn admin-action-btn-primary"
            onClick={onClose}
          >
            편집으로 돌아가기
          </button>
        </div>
      </div>

      <div className="admin-model-preview-body">
        <section className="admin-model-preview-main" aria-label="상세 페이지">
          {/* 폭을 바꾸면 iframe 을 새로 만든다 (문서 폭이 고정이라). */}
          {width === "pc" ? (
            <DesktopFrame key={`pc-${lang}`} title="상세 페이지 PC 미리보기">
              {page}
            </DesktopFrame>
          ) : (
            <PhoneFrame key={`mobile-${lang}`} title="상세 페이지 모바일 미리보기">
              {page}
            </PhoneFrame>
          )}
        </section>

        <aside className="admin-model-preview-side" aria-label="목록 카드">
          <h3 className="admin-model-preview-side-title">목록 카드</h3>
          <p className="admin-settings-hint">썸네일은 정사각형으로 잘려 보여요.</p>
          <div ref={cardRef} className="admin-model-preview-card">
            <div className="l2d-shell admin-model-preview-card-bg">
              <ModelCard model={model} locale={lang} />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
