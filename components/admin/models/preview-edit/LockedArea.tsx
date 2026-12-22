"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Lock } from "lucide-react";

// 미리보기에서 수정하지 않는 영역. 안은 inert(눌러도 동작 없음) 로 두고,
// 마우스를 올리거나 포커스하면 어디서 바꾸는지 안내한다 (모바일 폭에서는 탭하면 포커스로 안내가 열린다).

/** 안의 링크와 버튼이 동작하지 않게 (React 18 타입에 inert prop 이 없어 속성으로 넣는다) */
export function Inert({ children, contents = false }: { children: ReactNode; contents?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.setAttribute("inert", "");
  }, []);
  return (
    <div ref={ref} className={contents ? "mpe-contents" : "mpe-inert"}>
      {children}
    </div>
  );
}

export default function LockedArea({
  message,
  action,
  compact = false,
  children,
}: {
  message: string;
  action?: { label: string; onClick: () => void };
  /** 버튼 하나 정도의 작은 영역: 안내를 가운데에 */
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`mpe-locked${compact ? " mpe-locked-compact" : ""}`}
      tabIndex={0}
      aria-label={message}
    >
      <Inert>{children}</Inert>
      <div className="mpe-locked-hint" role="note">
        <span className="mpe-locked-text">
          <Lock size={13} strokeWidth={2.5} aria-hidden="true" />
          {message}
        </span>
        {action && (
          <button type="button" className="mpe-locked-btn" onClick={action.onClick}>
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}
