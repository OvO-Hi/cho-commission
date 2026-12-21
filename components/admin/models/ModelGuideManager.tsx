"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";

import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { SETTING_KEYS } from "@/lib/admin/setting-keys";
import { useDirtyGuard } from "@/lib/admin/useDirtyGuard";
import { translateText } from "@/lib/i18n/translate-client";
import { createClient } from "@/lib/supabase/client";
import type { Database, Language } from "@/types/database";

// 모델 판매 관리 > 구매 안내 문구. 모델 상세의 "구매 문의" 모달 문구 (모든 모델 공통).
// 저장 방식은 사이트 설정과 같다: settings 의 (key, language) row 를 있으면 UPDATE, 없으면 INSERT.
// 이 화면은 model_guide_* 네 키만 다루고, 연락처(X, 메일)는 사이트 설정에서 관리한다.

const FIELDS = [
  { key: SETTING_KEYS.modelGuideTitle, label: "제목", rows: 1, context: "판매 모델 구매 안내 모달 제목" },
  { key: SETTING_KEYS.modelGuideBody1, label: "본문 1", rows: 3, context: "판매 모델 구매 안내 본문 (한정 판매 안내)" },
  { key: SETTING_KEYS.modelGuideBody2, label: "본문 2", rows: 3, context: "판매 모델 구매 안내 본문 (결제와 연락 안내)" },
  { key: SETTING_KEYS.modelGuideClosing, label: "맺음말", rows: 1, context: "판매 모델 구매 안내 맺음말" },
] as const;

type GuideKey = (typeof FIELDS)[number]["key"];
type Values = Record<GuideKey, string>;

function toValues(initial: Record<string, string>): Values {
  const v = {} as Values;
  for (const f of FIELDS) v[f.key] = initial[f.key] ?? "";
  return v;
}

async function upsertForLocale(
  supabase: SupabaseClient<Database>,
  key: string,
  value: string,
  lang: Language,
) {
  const { data: existing, error: findErr } = await supabase
    .from("settings")
    .select("id")
    .eq("key", key)
    .eq("language", lang)
    .maybeSingle();
  if (findErr) return { error: findErr };
  if (existing) {
    return supabase.from("settings").update({ value }).eq("id", existing.id);
  }
  const { data: koRow } = await supabase
    .from("settings")
    .select("translation_key")
    .eq("key", key)
    .eq("language", "ko")
    .maybeSingle();
  return supabase.from("settings").insert({
    key,
    value,
    language: lang,
    translation_key: koRow?.translation_key ?? crypto.randomUUID(),
  });
}

export default function ModelGuideManager({
  initial,
  locale,
  aiTranslationEnabled,
}: {
  initial: Record<string, string>;
  locale: Language;
  aiTranslationEnabled: boolean;
}) {
  const router = useRouter();
  const initialValues = useMemo(() => toValues(initial), [initial]);
  const [values, setValues] = useState<Values>(initialValues);
  const [snapshot, setSnapshot] = useState<Values>(initialValues);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setValues(initialValues);
    setSnapshot(initialValues);
  }, [initialValues]);

  const changed = FIELDS.filter((f) => values[f.key] !== snapshot[f.key]);
  useDirtyGuard(changed.length, save);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }

  async function save(): Promise<void> {
    if (changed.length === 0 || saving) return;
    setSaving(true);
    setError(null);
    const supabase = createClient();
    const fields = changed.map((f) => ({ ...f, value: values[f.key].trim() }));
    const results = await Promise.all(
      fields.map((f) => upsertForLocale(supabase, f.key, f.value, locale)),
    );
    const failed = results.find((r) => r.error);
    if (failed) {
      console.error("[admin/model-guide] save failed:", failed.error?.message);
      setSaving(false);
      setError("저장 중 오류가 발생했습니다. 잠시 후 다시 저장해 보시기 바랍니다.");
      throw new Error(failed.error?.message ?? "save failed");
    }
    setSnapshot(values);
    showToast("저장되었습니다");

    if (locale === "ko" && aiTranslationEnabled) {
      const translatable = fields.filter((f) => f.value !== "");
      if (
        translatable.length > 0 &&
        window.confirm(
          `변경된 문구 ${translatable.length}개의 영어/일본어 번역본도 만드시겠습니까?\n\n` +
            `기존 번역본을 덮어씁니다. AI 번역 비용이 발생합니다.\n\n` +
            `[확인] 예, 번역합니다\n[취소] 아니오, 한국어만`,
        )
      ) {
        let ok = 0;
        let fail = 0;
        for (const f of translatable) {
          try {
            const r = await translateText(f.value, ["en", "jp"], f.context);
            for (const lang of ["en", "jp"] as const) {
              const { error: e } = await upsertForLocale(
                supabase,
                f.key,
                r.translations[lang] ?? f.value,
                lang,
              );
              if (e) throw new Error(e.message);
            }
            ok++;
          } catch (e) {
            fail++;
            console.error(`[admin/model-guide] translation failed for ${f.key}:`, e);
          }
        }
        showToast(fail > 0 ? `${ok}개 번역 성공, ${fail}개 실패` : `${ok}개 번역 완료`);
      }
    }
    setSaving(false);
    router.refresh();
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    save().catch(() => {});
  }

  return (
    <form className="admin-main-card" onSubmit={handleSubmit}>
      <AdminPageHeader
        title="구매 안내 문구"
        sub="모델 상세의 구매 문의 창에 표시되는 문구입니다. 모든 모델에 공통이고, 언어 탭마다 따로 입력합니다. 연락처(X, 메일)는 사이트 설정에서 바꿀 수 있습니다."
        locale={locale}
      />

      <div className="admin-settings-fields">
        {FIELDS.map((f) => {
          const id = `model-guide-${f.key}`;
          return (
            <div key={f.key} className="admin-settings-field">
              <label htmlFor={id} className="admin-settings-label">
                {f.label}
              </label>
              {f.rows > 1 ? (
                <textarea
                  id={id}
                  className="admin-form-input admin-settings-textarea"
                  rows={f.rows}
                  value={values[f.key]}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, [f.key]: e.target.value }))
                  }
                />
              ) : (
                <input
                  id={id}
                  type="text"
                  className="admin-form-input"
                  value={values[f.key]}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, [f.key]: e.target.value }))
                  }
                />
              )}
            </div>
          );
        })}
        <p className="admin-settings-hint">
          본문이 비어 있으면 그 문단은 표시되지 않습니다. 소제목 CONTACT 와 연락처 표기는 고정입니다.
        </p>
      </div>

      <div className="admin-settings-footer">
        {error ? (
          <span className="admin-settings-toast admin-settings-toast-err">{error}</span>
        ) : toast ? (
          <span className="admin-settings-toast">{toast}</span>
        ) : null}
        <button
          type="submit"
          className="admin-action-btn admin-action-btn-primary"
          disabled={changed.length === 0 || saving}
        >
          {saving ? "저장 중..." : "변경사항 저장"}
        </button>
      </div>
    </form>
  );
}
