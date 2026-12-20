import type { ReactNode } from "react";

// 화면 하단에 늘 보이는 작업 바 (저장 상태 + 버튼).
// 기존 AdminSaveBar(변경이 있을 때만 올라옴) 와 같은 위치와 모양(admin-save-bar 클래스) 이고, 항상 보인다.
// 모바일 어드민의 햄버거 버튼이 왼쪽 위에 떠 있어 위쪽 대신 아래에 둔다.
export default function AdminActionBar({
  status,
  children,
}: {
  status: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="admin-save-bar is-visible admin-action-bar" role="region" aria-label="작업 바">
      <div className="admin-save-bar-inner">
        <span className="admin-action-bar-status" aria-live="polite">
          {status}
        </span>
        <div className="admin-action-bar-buttons">{children}</div>
      </div>
    </div>
  );
}
