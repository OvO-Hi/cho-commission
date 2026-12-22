"use client";

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

import type { ModelPurchaseGuide } from "@/lib/models/types";

import CopyEmailButton from "./CopyEmailButton";

// "구매 문의" 버튼 + 모델 구매 안내 모달.
// 모달 문구(guide) 는 공통 설정값(settings 의 model_guide_*, 어드민 "모델 판매 관리 > 구매 안내 문구") 이고,
// 연락처 값(contact) 은 settings 의 sns_x / sns_email.
// 판매완료면 버튼을 비활성화하고 아래에 안내 문구를 둔다.
// 모달: Esc / 바깥(overlay) 클릭으로 닫힘, 열리면 닫기 버튼에 포커스, Tab 은 모달 안에서만 순환,
// 닫히면 원래 버튼으로 포커스 복귀, 열려 있는 동안 배경 스크롤 잠금.
// 모달은 body 로 portal 한다. 부모 .l2d-card 의 backdrop-filter 가 position: fixed 의
// 기준 박스를 카드로 바꿔, 그 안에 두면 overlay 가 화면 전체를 덮지 못하기 때문.
export default function ModelInquiry({
  soldOut,
  contact,
  guide,
  labels,
}: {
  soldOut: boolean;
  contact: { x: string; email: string };
  guide: ModelPurchaseGuide;
  labels: {
    button: string;
    soldOutNote: string;
    close: string;
    copyHint: string;
    copied: string;
  };
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const noteId = useId();

  useEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      trigger?.focus();
    };
  }, [open]);

  return (
    <div className="model-inquiry">
      <button
        ref={triggerRef}
        type="button"
        className="l2d-form-submit model-inquiry-btn"
        disabled={soldOut}
        aria-describedby={soldOut ? noteId : undefined}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {labels.button}
      </button>
      {soldOut && (
        <p id={noteId} className="model-inquiry-note">
          {labels.soldOutNote}
        </p>
      )}

      {open &&
        createPortal(
          <ModelInquiryModal
            guide={guide}
            contact={contact}
            labels={labels}
            titleId={titleId}
            dialogRef={dialogRef}
            closeRef={closeRef}
            onClose={() => setOpen(false)}
          />,
          document.body,
        )}
    </div>
  );
}

// 모달 본문 (overlay 포함). 공개 페이지는 위 ModelInquiry 가 body 로 portal 해서 쓰고,
// 어드민 구매 안내 문구 미리보기는 같은 마크업을 iframe 안에 바로 그린다.
// slots 는 그 미리보기만 쓰는 자리(문구 바로 수정, 연락처 안내). 공개 페이지는 넘기지 않는다.
export type ModelInquiryModalSlots = {
  title?: ReactNode;
  /** 본문 문단 자리 전체 (비어 있는 문단도 수정할 수 있게) */
  paragraphs?: ReactNode;
  closing?: ReactNode;
  wrapContacts?: (node: ReactNode) => ReactNode;
};

export function ModelInquiryModal({
  guide,
  contact,
  labels,
  titleId,
  dialogRef,
  closeRef,
  onClose,
  slots,
}: {
  guide: ModelPurchaseGuide;
  contact: { x: string; email: string };
  labels: { button: string; close: string; copyHint: string; copied: string };
  titleId: string;
  dialogRef?: RefObject<HTMLDivElement>;
  closeRef?: RefObject<HTMLButtonElement>;
  onClose: () => void;
  slots?: ModelInquiryModalSlots;
}) {
  // X 핸들은 "@cho__913" 처럼 저장돼 있어 프로필 링크용으로 @ 를 뗀다.
  const xHandle = contact.x.replace(/^@/, "");

  const contacts = (
    <ul className="model-modal-contacts">
      <li>
        <span className="model-modal-contact-label">
          {guide.xLabel}
          <span className="model-modal-contact-colon" aria-hidden="true">
            {" :"}
          </span>
        </span>
        <span className="model-modal-contact-value">
          <a
            href={`https://x.com/${encodeURIComponent(xHandle)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {contact.x}
          </a>
        </span>
      </li>
      <li>
        <span className="model-modal-contact-label">
          {guide.emailLabel}
          <span className="model-modal-contact-colon" aria-hidden="true">
            {" :"}
          </span>
        </span>
        <span className="model-modal-contact-value">
          <CopyEmailButton
            email={contact.email}
            labels={{ hint: labels.copyHint, copied: labels.copied }}
          />
        </span>
      </li>
    </ul>
  );

  return (
    <div
      className="admin-modal-overlay model-modal-overlay"
      onMouseDown={(e) => {
        // overlay 자체를 눌렀을 때만 닫는다 (모달 안에서 드래그하다 밖에서 놓는 경우 제외).
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="admin-modal-card model-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <button
          ref={closeRef}
          type="button"
          className="admin-modal-close"
          aria-label={labels.close}
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
        <h2 id={titleId} className="admin-modal-title model-modal-title">
          {slots?.title ?? (guide.title || labels.button)}
        </h2>
        {slots?.paragraphs ??
          guide.paragraphs.map((p, i) => (
            <p key={i} className="model-modal-body">
              {p}
            </p>
          ))}
        <h3 className="model-modal-contact-heading">{guide.contactHeading}</h3>
        {slots?.wrapContacts ? slots.wrapContacts(contacts) : contacts}
        <p className="model-modal-closing">{slots?.closing ?? guide.closing}</p>
      </div>
    </div>
  );
}
