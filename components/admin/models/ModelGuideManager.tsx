"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";

import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { SETTING_KEYS } from "@/lib/admin/setting-keys";
import { useDirtyGuard } from "@/lib/admin/useDirtyGuard";
import { translateText } from "@/lib/i18n/translate-client";
import { createClient } from "@/lib/supabase/client";
import type { SiteContact } from "@/lib/site-contact";
import type { Database, Language } from "@/types/database";

import GuidePreview, { type GuideText } from "./preview-edit/GuidePreview";

// 모델 판매 관리 > 구매 안내 문구. 모델 상세의 "구매 문의" 모달 문구 (모든 모델 공통).
// 저장 방식은 사이트 설정과 같다: settings 의 (key, language) row 를 있으면 UPDATE, 없으면 INSERT.
// 이 화면은 model_guide_* 네 키만 다루고, 연락처(X, 메일)는 사이트 설정에서 관리한다.
// 미리보기(preview-edit/GuidePreview): 구매 문의 모달을 지금 문구로 보여주고, 문구를 그 자리에서 고친다.
// 미리보기 언어를 바꾸면 그 언어 문구를 고치므로, 상태는 세 언어를 모두 들고 저장할 때 바뀐 언어만 쓴다.

const FIELDS = [
  { key: SETTING_KEYS.modelGuideTitle, label: "제목", rows: 1, context: "판매 모델 구매 안내 모달 제목" },
  { key: SETTING_KEYS.modelGuideBody1, label: "본문 1", rows: 3, context: "판매 모델 구매 안내 본문 (한정 판매 안내)" },
  { key: SETTING_KEYS.modelGuideBody2, label: "본문 2", rows: 3, context: "판매 모델 구매 안내 본문 (결제와 연락 안내)" },
  { key: SETTING_KEYS.modelGuideClosing, label: "맺음말", rows: 1, context: "판매 모델 구매 안내 맺음말" },
] as const;

type GuideKey = (typeof FIELDS)[number]["key"];
type Values = Record<GuideKey, string>;
type AllValues = Record<Language, Values>;

const LANGS: Language[] = ["ko", "en", "jp"];

// 미리보기 칸 이름 ↔ settings 키
const TEXT_KEY: Record<keyof GuideText, GuideKey> = {
  title: SETTING_KEYS.modelGuideTitle,
  body1: SETTING_KEYS.modelGuideBody1,
  body2: SETTING_KEYS.modelGuideBody2,
  closing: SETTING_KEYS.modelGuideClosing,
};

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
  contacts,
  locale,
  aiTranslationEnabled,
}: {
  /** 언어별 저장된 값. 그 언어 row 가 하나도 없으면 null (공개 페이지는 KO 로 대체한다) */
  initial: Record<Language, Record<string, string> | null>;
  /** 미리보기 모달의 연락처 (사이트 설정 값) */
  contacts: Record<Language, SiteContact>;
  locale: Language;
  aiTranslationEnabled: boolean;
}) {
  const router = useRouter();
  const initialValues = useMemo(() => {
    const all = {} as AllValues;
    for (const l of LANGS) all[l] = toValues(initial[l] ?? {});
    return all;
  }, [initial]);
  const [allValues, setAllValues] = useState<AllValues>(initialValues);
  const [snapshot, setSnapshot] = useState<AllValues>(initialValues);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    setAllValues(initialValues);
    setSnapshot(initialValues);
  }, [initialValues]);

  const values = allValues[locale];
  function setValues(update: (v: Values) => Values) {
    setAllValues((all) => ({ ...all, [locale]: update(all[locale]) }));
  }

  // 언어별 바뀐 칸
  const changedBy = {} as Record<Language, (typeof FIELDS)[number][]>;
  for (const l of LANGS) {
    changedBy[l] = FIELDS.filter((f) => allValues[l][f.key] !== snapshot[l][f.key]);
  }
  const changedCount = LANGS.reduce((n, l) => n + changedBy[l].length, 0);
  useDirtyGuard(changedCount, save);

  // 미리보기에 보일 문구. 그 언어가 아직 한 번도 저장되지 않았고 고친 것도 없으면 공개 페이지처럼 KO 문구.
  function previewText(lang: Language): GuideText {
    const useKo = lang !== "ko" && initial[lang] === null && changedBy[lang].length === 0;
    const v = allValues[useKo ? "ko" : lang];
    return {
      title: v[TEXT_KEY.title],
      body1: v[TEXT_KEY.body1],
      body2: v[TEXT_KEY.body2],
      closing: v[TEXT_KEY.closing],
    };
  }

  function changeFromPreview(lang: Language, patch: Partial<GuideText>) {
    setAllValues((all) => {
      // KO 로 대체해 보이던 언어를 처음 고치면 보이던 문구에서 시작한다.
      const base = { ...all[lang] };
      if (lang !== "ko" && initial[lang] === null && changedBy[lang].length === 0) {
        for (const f of FIELDS) base[f.key] = all.ko[f.key];
      }
      for (const [k, v] of Object.entries(patch) as [keyof GuideText, string][]) {
        base[TEXT_KEY[k]] = v;
      }
      return { ...all, [lang]: base };
    });
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }

  async function save(): Promise<void> {
    if (changedCount === 0 || saving) return;
    setSaving(true);
    setError(null);
    const supabase = createClient();
    const writes = LANGS.flatMap((lang) =>
      changedBy[lang].map((f) => ({ ...f, lang, value: allValues[lang][f.key].trim() })),
    );
    const results = await Promise.all(
      writes.map((w) => upsertForLocale(supabase, w.key, w.value, w.lang)),
    );
    const failed = results.find((r) => r.error);
    if (failed) {
      console.error("[admin/model-guide] save failed:", failed.error?.message);
      setSaving(false);
      setError("저장 중 오류가 발생했습니다. 잠시 후 다시 저장해 보시기 바랍니다.");
      throw new Error(failed.error?.message ?? "save failed");
    }
    setSnapshot(allValues);
    showToast("저장되었습니다");

    // KO 에서 바뀐 문구만 번역한다. 같은 칸을 EN, JP 에서 직접 고쳤으면 그 언어는 번역으로 덮지 않는다.
    if (aiTranslationEnabled) {
      const translatable = writes.filter((w) => w.lang === "ko" && w.value !== "");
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
              if (changedBy[lang].some((c) => c.key === f.key)) continue;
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
    <>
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
            type="button"
            className="admin-action-btn"
            onClick={() => setPreviewOpen(true)}
            disabled={saving}
          >
            미리보기
          </button>
          <button
            type="submit"
            className="admin-action-btn admin-action-btn-primary"
            disabled={changedCount === 0 || saving}
          >
            {saving ? "저장 중..." : "변경사항 저장"}
          </button>
        </div>
      </form>

      {/* 폼 밖에 둔다: 미리보기 띠의 버튼이 폼 제출로 이어지지 않게 */}
      {previewOpen && (
        <GuidePreview
          editorLocale={locale}
          getText={previewText}
          onChange={changeFromPreview}
          contacts={contacts}
          dirty={changedCount > 0}
          busy={saving}
          canSave={!saving && changedCount > 0}
          onSave={() => save().catch(() => {})}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </>
  );
}
