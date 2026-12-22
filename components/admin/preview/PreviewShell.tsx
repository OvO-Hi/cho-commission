"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import Segment from "@/components/admin/Segment";
// 안내 띠와 바로 수정 표시 스타일 (어드민에서만 불러오는 파일)
import "@/components/admin/models/preview-edit/preview-edit.css";
import type { Language } from "@/types/database";

import { DesktopFrame, PhoneFrame } from "./PreviewFrames";

// 어드민 미리보기 공통 틀 (모델 편집, 이용 규약, 구매 안내 문구).
//   - 전체 화면 위에 안내 띠 + 공개 페이지 iframe(PreviewFrames) + 선택적인 옆 패널.
//   - 안내 띠: 바로 수정 안내, 저장 상태("저장되지 않은 변경이 있습니다"), 입력 오류,
//     언어(KO/EN/JP), 폭(PC/모바일), "수정 표시 숨기기", 편집으로 돌아가기, 저장.
//   - 열리면 돌아가기 버튼에 포커스, Esc 로 닫기, 뒤 화면 스크롤 잠금.
//     미리보기 안(iframe) 의 Esc 는 iframe 문서에서 끝나므로 바로 수정 취소와 겹치지 않는다.
//   - 그릴 내용은 children(lang, showMarks). showMarks 가 꺼지면 수정 칸 없이 공개 화면 그대로 그린다.
// 상태(입력값) 는 각 관리 화면이 들고 있고, 이 틀은 보기 설정(언어, 폭, 수정 표시) 만 가진다.

export type PreviewView = { lang: Language; showMarks: boolean };

type Width = "pc" | "mobile";

const LANGS: Language[] = ["ko", "en", "jp"];
const LANG_LABEL: Record<Language, string> = { ko: "KO", en: "EN", jp: "JP" };

export default function PreviewShell({
  label,
  initialLang,
  editHint = "글자를 눌러 바로 수정할 수 있습니다.",
  note,
  dirty,
  busy,
  busyLabel = "저장 중...",
  savedText = "저장된 내용과 같습니다.",
  errors = [],
  canSave,
  saveLabel = "저장",
  onSave,
  onClose,
  side,
  children,
}: {
  /** 대화상자 이름 (예: 이용 규약 미리보기) */
  label: string;
  initialLang: Language;
  /** 수정 표시가 켜져 있을 때 맨 위 안내 */
  editHint?: string;
  /** 언어별 추가 안내 (편집 화면과 다른 언어를 보고 있을 때 등) */
  note?: (view: PreviewView) => ReactNode;
  dirty: boolean;
  busy: boolean;
  busyLabel?: string;
  /** 변경이 없을 때 상태 줄 */
  savedText?: string;
  /** 저장을 막은 입력 오류 */
  errors?: string[];
  canSave: boolean;
  saveLabel?: string;
  onSave: () => void;
  onClose: () => void;
  side?: (view: PreviewView) => ReactNode;
  children: (view: PreviewView) => ReactNode;
}) {
  const [lang, setLang] = useState<Language>(initialLang);
  const [width, setWidth] = useState<Width>("pc");
  const [showMarks, setShowMarks] = useState(true);
  const backRef = useRef<HTMLButtonElement>(null);
  const view: PreviewView = { lang, showMarks };

  // onClose 는 매 렌더 새 함수라 ref 로.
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

  const page = children(view);
  const sideNode = side?.(view);
  const noteNode = note?.(view);

  return (
    <div className="admin-model-preview" role="dialog" aria-modal="true" aria-label={label}>
      <div className="admin-model-preview-bar">
        <div className="admin-model-preview-status">
          <p className="admin-model-preview-notice">
            {showMarks ? editHint : "수정 표시를 숨겼습니다. 공개 페이지와 같은 모습입니다."}
          </p>
          {noteNode && <p className="admin-model-preview-sub">{noteNode}</p>}
          <div role="status" aria-live="polite">
            {busy ? (
              <p className="admin-model-preview-saved">{busyLabel}</p>
            ) : dirty ? (
              <p className="admin-model-preview-dirty">● 저장되지 않은 변경이 있습니다</p>
            ) : (
              <p className="admin-model-preview-saved">{savedText}</p>
            )}
          </div>
          {errors.length > 0 && (
            <ul className="admin-model-preview-errors" role="alert">
              {errors.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
          )}
        </div>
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
          <label className="admin-model-preview-marks">
            <input
              type="checkbox"
              checked={!showMarks}
              onChange={(e) => setShowMarks(!e.target.checked)}
            />
            수정 표시 숨기기
          </label>
          <button ref={backRef} type="button" className="admin-action-btn" onClick={onClose}>
            편집으로 돌아가기
          </button>
          <button
            type="button"
            className="admin-action-btn admin-action-btn-primary"
            onClick={onSave}
            disabled={!canSave}
          >
            {busy ? busyLabel : saveLabel}
          </button>
        </div>
      </div>

      <div className={`admin-model-preview-body${sideNode ? "" : " is-single"}`}>
        <section className="admin-model-preview-main" aria-label="공개 화면">
          {/* 폭이나 언어를 바꾸면 iframe 을 새로 만든다 (문서 폭이 고정이라). */}
          {width === "pc" ? (
            <DesktopFrame key={`pc-${lang}`} title={`${label} PC`} interactive={showMarks}>
              {page}
            </DesktopFrame>
          ) : (
            <PhoneFrame key={`mobile-${lang}`} title={`${label} 모바일`} interactive={showMarks}>
              {page}
            </PhoneFrame>
          )}
        </section>
        {sideNode}
      </div>
    </div>
  );
}
