"use client";

import { Trash2 } from "lucide-react";

// 항목 삭제 버튼 (휴지통 아이콘). 마우스를 올리면 "삭제" 툴팁, 스크린리더는 aria-label 로 읽는다.
export default function DeleteIconButton({
  label,
  onClick,
  disabled,
}: {
  // 예: "LB 작가님 삭제"
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="admin-item-delete"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title="삭제"
    >
      <Trash2 size={16} strokeWidth={1.8} aria-hidden />
    </button>
  );
}
