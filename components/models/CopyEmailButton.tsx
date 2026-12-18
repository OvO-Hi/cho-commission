"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Copy } from "lucide-react";

// 구매 문의 모달의 메일 주소. 누르면 클립보드에 복사하고 옆에 "복사되었습니다" 를 2초 보여준다.
// 버튼이라 키보드(Enter / Space) 로도 동작한다.
// navigator.clipboard 를 못 쓰는 환경(비보안 컨텍스트, 권한 거부 등) 에서는
// 주소 텍스트를 선택 상태로 만들어 사용자가 직접 복사할 수 있게 한다.
const COPIED_VISIBLE_MS = 2000;

export default function CopyEmailButton({
  email,
  labels,
}: {
  email: string;
  labels: { hint: string; copied: string };
}) {
  const [copied, setCopied] = useState(false);
  const textRef = useRef<HTMLSpanElement>(null);
  const timerRef = useRef<number | null>(null);
  const hintId = useId();

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  function selectText() {
    const el = textRef.current;
    const selection = window.getSelection();
    if (!el || !selection) return;
    const range = document.createRange();
    range.selectNodeContents(el);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  async function handleClick() {
    try {
      if (!navigator.clipboard?.writeText)
        throw new Error("clipboard unavailable");
      await navigator.clipboard.writeText(email);
    } catch {
      selectText();
      return;
    }
    setCopied(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(
      () => setCopied(false),
      COPIED_VISIBLE_MS,
    );
  }

  return (
    <span className="model-copy">
      <button
        type="button"
        className="model-copy-btn"
        onClick={handleClick}
        title={labels.hint}
        aria-describedby={hintId}
      >
        <span ref={textRef} className="model-copy-text">
          {email}
        </span>
        <Copy size={14} aria-hidden="true" className="model-copy-icon" />
      </button>
      <span id={hintId} className="sr-only">
        {labels.hint}
      </span>
      {/* live region 은 항상 DOM 에 두고 내용만 바꿔야 낭독된다. */}
      <span className="model-copy-status" role="status">
        {copied ? labels.copied : ""}
      </span>
    </span>
  );
}
