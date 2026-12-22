"use client";

import type { SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";

// 어드민 공용 드롭다운. 브라우저 기본 화살표를 없애고(appearance: none)
// 오른쪽 테두리에서 안쪽으로 떨어진 자리에 화살표 아이콘을 직접 그린다.
// Chrome 과 Safari 의 기본 화살표 위치가 달라 생기는 차이를 없애려는 목적.
// variant="compact" 는 옆의 admin-action-btn 과 높이를 맞춘 작은 크기 (목록 줄 안에서 사용).
type Props = SelectHTMLAttributes<HTMLSelectElement> & {
  variant?: "default" | "compact";
  wrapperClassName?: string;
};

export default function AdminSelect({
  variant = "default",
  className,
  wrapperClassName,
  children,
  ...rest
}: Props) {
  return (
    <span
      className={[
        "admin-select",
        variant === "compact" ? "admin-select-compact" : "",
        wrapperClassName ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <select
        className={["admin-form-input", "admin-select-input", className ?? ""]
          .filter(Boolean)
          .join(" ")}
        {...rest}
      >
        {children}
      </select>
      <ChevronDown className="admin-select-arrow" size={16} aria-hidden="true" />
    </span>
  );
}
