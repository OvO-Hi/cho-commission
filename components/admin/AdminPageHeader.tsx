import type { SaveState } from "@/lib/admin/useSaveIndicator";
import type { Language } from "@/types/database";

const LOCALE_BADGE: Record<Language, string> = { ko: "KO", en: "EN", jp: "JP" };

// 새 어드민 화면(협업 작가 / 모델 판매) 공통 상단. 기존 매니저의 toolbar 마크업과 클래스 그대로.
export default function AdminPageHeader({
  title,
  sub,
  locale,
  saveState,
}: {
  title: string;
  sub: string;
  locale?: Language;
  saveState?: SaveState;
}) {
  return (
    <div className="admin-notices-toolbar">
      <div>
        <h1 className="admin-main-title">
          {title}
          {locale && (
            <>
              {" "}
              <span
                className="admin-locale-badge"
                aria-label={`현재 ${LOCALE_BADGE[locale]} 탭`}
              >
                {LOCALE_BADGE[locale]}
              </span>
            </>
          )}
        </h1>
        <p className="admin-notices-sub">{sub}</p>
      </div>
      {saveState && (
        <div
          className={`admin-samples-save-indicator admin-samples-save-${saveState}`}
          aria-live="polite"
        >
          {saveState === "saving" && "저장 중..."}
          {saveState === "saved" && "✓ 저장됨"}
          {saveState === "error" && "저장 실패"}
        </div>
      )}
    </div>
  );
}
