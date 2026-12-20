"use client";

import { useEffect, useRef } from "react";

// 삭제 확인 모달. 배너 관리의 삭제 확인(admin-confirm-*) 과 같은 마크업과 클래스.
// Esc, 바깥 클릭, 취소로 닫히고 삭제 중에는 닫히지 않는다. 열리면 취소 버튼에 포커스(실수로 Enter 삭제 방지).
export default function ConfirmDeleteDialog({
  title,
  message,
  busy,
  onCancel,
  onConfirm,
}: {
  title: string;
  message: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !busy) onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  return (
    <div
      className="admin-confirm-overlay"
      onClick={() => !busy && onCancel()}
      role="presentation"
    >
      <div
        className="admin-confirm-modal"
        onClick={(e) => e.stopPropagation()}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="admin-confirm-delete-title"
        aria-describedby="admin-confirm-delete-msg"
      >
        <h3 id="admin-confirm-delete-title" className="admin-confirm-title">
          {title}
        </h3>
        <p id="admin-confirm-delete-msg" className="admin-confirm-msg">
          {message}
        </p>
        <div className="admin-confirm-actions">
          <button
            ref={cancelRef}
            type="button"
            className="admin-action-btn"
            onClick={onCancel}
            disabled={busy}
          >
            취소
          </button>
          <button
            type="button"
            className="admin-action-btn admin-action-btn-danger"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? "삭제 중..." : "삭제"}
          </button>
        </div>
      </div>
    </div>
  );
}
