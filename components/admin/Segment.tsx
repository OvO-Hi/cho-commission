"use client";

// 두세 가지 중 하나를 고르는 붙은 버튼 (판매중 / 판매완료, PC / 모바일 등).
export default function Segment<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="admin-segment" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={`admin-segment-btn${o.value === value ? " is-active" : ""}`}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          disabled={disabled}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
