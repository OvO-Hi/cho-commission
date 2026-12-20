"use client";

// 공개 여부 토글. 슬롯 관리의 "신청 받음" 토글(admin-toggle) 과 같은 스위치 마크업과 클래스.
export default function PublishToggle({
  checked,
  onChange,
  disabled,
  name,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  // 스크린리더용 대상 이름 (예: 작가 이름). "OOO 공개" 로 읽힌다.
  name: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={`${name} 공개`}
      className={`admin-toggle admin-publish-toggle${checked ? " admin-toggle-on" : ""}`}
      onClick={() => onChange(!checked)}
      disabled={disabled}
    >
      <span className="admin-toggle-track" aria-hidden />
      <span
        className={`admin-toggle-label${checked ? "" : " admin-toggle-label-off"}`}
        aria-hidden
      >
        {checked ? "공개 중" : "비공개"}
      </span>
    </button>
  );
}
