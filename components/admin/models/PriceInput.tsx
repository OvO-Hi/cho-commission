"use client";

import { useLayoutEffect, useRef, forwardRef, useImperativeHandle } from "react";

// 통화 기호가 붙은 가격 입력칸. 천 단위 쉼표로 보여주고 값은 숫자(정수) 로 넘긴다. 비우면 null.
// 쉼표가 늘거나 줄어도 커서가 입력하던 숫자 뒤에 머물도록 숫자 개수 기준으로 위치를 되돌린다.

function format(value: number | null): string {
  return value === null ? "" : new Intl.NumberFormat("en-US").format(value);
}

const PriceInput = forwardRef<
  HTMLInputElement,
  {
    id: string;
    symbol: string;
    value: number | null;
    onChange: (v: number | null) => void;
    label: string;
    invalid?: boolean;
    describedBy?: string;
  }
>(function PriceInput({ id, symbol, value, onChange, label, invalid, describedBy }, ref) {
  const inputRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);
  // 입력 직후 되돌릴 커서 위치 (커서 앞 숫자 개수)
  const digitsBeforeCaret = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = inputRef.current;
    const digits = digitsBeforeCaret.current;
    if (!el || digits === null) return;
    digitsBeforeCaret.current = null;
    let pos = 0;
    let seen = 0;
    while (pos < el.value.length && seen < digits) {
      if (/\d/.test(el.value[pos])) seen++;
      pos++;
    }
    el.setSelectionRange(pos, pos);
  });

  return (
    <label className={`admin-price-input${invalid ? " is-invalid" : ""}`} htmlFor={id}>
      <span className="admin-price-symbol" aria-hidden>
        {symbol}
      </span>
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        className="admin-form-input"
        value={format(value)}
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(e) => {
          const raw = e.target.value;
          const caret = e.target.selectionStart ?? raw.length;
          digitsBeforeCaret.current = raw.slice(0, caret).replace(/\D/g, "").length;
          const digits = raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 12);
          onChange(digits === "" ? null : Number(digits));
        }}
      />
    </label>
  );
});

export default PriceInput;
