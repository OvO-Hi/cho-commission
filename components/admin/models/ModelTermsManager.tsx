"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminSaveBar from "@/components/admin/AdminSaveBar";
import RichTextEditor from "@/components/admin/RichTextEditor";
import CopyrightRulesEditor from "@/components/admin/notices/CopyrightRulesEditor";
import { SaveStateContext } from "@/components/admin/sample-blocks/save-state";
import { useDirtyGuard } from "@/lib/admin/useDirtyGuard";
import { useSaveIndicator } from "@/lib/admin/useSaveIndicator";
import { translateText } from "@/lib/i18n/translate-client";
import { createClient } from "@/lib/supabase/client";
import type {
  CopyrightColumn,
  CopyrightRule,
  CopyrightRuleValue,
  Language,
  ModelTermNotice,
} from "@/types/database";

// 모델 판매 관리 > 이용 규약 (모든 모델 공통, 커미션 공지와 별개).
//   - 공지 목록: 공지 관리의 "공지사항" 과 같은 리치 텍스트 에디터 (번호 목록 추가, 수정, 삭제, 순서는 에디터 안에서).
//     언어 탭별 1행. KO 저장 후 AI 번역 토글이 켜져 있으면 EN/JP 번역 제안 (공지 관리와 같은 흐름).
//   - 표: 공지 관리의 저작권 범위 편집기를 모델 표(model_copyright_*) 로 재사용. 즉시 저장, 라벨은 언어 탭별 직접 입력.

export default function ModelTermsManager({
  initialNotice,
  initialRules,
  initialColumns,
  initialValues,
  locale,
  aiTranslationEnabled,
}: {
  initialNotice: ModelTermNotice | null;
  initialRules: CopyrightRule[];
  initialColumns: CopyrightColumn[];
  initialValues: CopyrightRuleValue[];
  locale: Language;
  aiTranslationEnabled: boolean;
}) {
  const router = useRouter();
  const { saveState, notifier } = useSaveIndicator();
  const baseline = initialNotice?.content ?? "";
  const [draft, setDraft] = useState(baseline);
  const [busy, setBusy] = useState(false);
  const rowIdRef = useRef<string | undefined>(initialNotice?.id);

  useEffect(() => {
    setDraft(baseline);
    rowIdRef.current = initialNotice?.id;
  }, [baseline, initialNotice?.id]);

  const dirty = draft !== baseline;
  useDirtyGuard(dirty ? 1 : 0, handleSave);

  // 현재 언어 row 저장. 없으면 ko row 의 translation_key 로 INSERT (공지 관리와 같은 방식).
  async function persist(html: string, lang: Language): Promise<void> {
    const supabase = createClient();
    const { data: existing, error: findErr } = await supabase
      .from("model_term_notices")
      .select("id")
      .eq("language", lang)
      .maybeSingle();
    if (findErr) throw new Error(findErr.message);
    if (existing) {
      const { error } = await supabase
        .from("model_term_notices")
        .update({ content: html })
        .eq("id", existing.id);
      if (error) throw new Error(error.message);
      return;
    }
    const { data: koRow } = await supabase
      .from("model_term_notices")
      .select("translation_key")
      .eq("language", "ko")
      .maybeSingle();
    const { error } = await supabase.from("model_term_notices").insert({
      content: html,
      language: lang,
      translation_key: koRow?.translation_key ?? crypto.randomUUID(),
    });
    if (error) throw new Error(error.message);
  }

  async function handleSave(): Promise<void> {
    if (!dirty || busy) return;
    setBusy(true);
    notifier.notifySaving();
    try {
      await persist(draft, locale);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "unknown error";
      console.error("[admin/model-terms] save failed:", msg);
      notifier.notifyError();
      setBusy(false);
      alert(`저장 중 오류가 발생했습니다.\n(${msg})`);
      throw e;
    }
    notifier.notifySaved();

    if (locale === "ko" && aiTranslationEnabled) {
      const proceed = window.confirm(
        `"모델 이용 규약" 의 영어/일본어 번역본도 만드시겠습니까?\n\n` +
          `기존 번역본이 있으면 덮어씁니다. AI 번역 비용이 발생합니다.\n\n` +
          `[확인] 예, 번역합니다\n[취소] 아니오, 한국어만`,
      );
      if (proceed) {
        notifier.notifySaving();
        try {
          const r = await translateText(draft, ["en", "jp"], "판매용 Live2D 모델 이용 규약");
          for (const lang of ["en", "jp"] as const) {
            const value = r.translations[lang];
            if (value) await persist(value, lang);
          }
          notifier.notifySaved();
          alert("영어/일본어 번역본을 저장했습니다.");
        } catch (e) {
          const msg = e instanceof Error ? e.message : "unknown error";
          console.error("[admin/model-terms] translate failed:", msg);
          notifier.notifyError();
          alert(`번역에 실패했습니다. 한국어는 그대로 저장되었습니다.\n(${msg})`);
        }
      }
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <SaveStateContext.Provider value={notifier}>
      <div className="admin-main-card">
        <AdminPageHeader
          title="이용 규약"
          sub="모델 상세 페이지 아래 이용 규약을 관리합니다. 모든 판매 모델에 공통으로 표시되고, 커미션 공지와는 따로 저장됩니다."
          locale={locale}
          saveState={saveState}
        />

        <div className="admin-notices-sections">
          <section className="admin-notices-section">
            <h2 className="admin-notices-section-title">공지사항</h2>
            <p className="admin-settings-hint">
              번호 목록으로 입력하면 상세 페이지에 01, 02 번호가 붙어 표시됩니다.
            </p>
            <RichTextEditor
              key={`${locale}-${initialNotice?.id ?? "new"}`}
              value={baseline}
              autoSave={false}
              onChange={setDraft}
            />
          </section>

          <section className="admin-notices-section">
            <h2 className="admin-notices-section-title">저작권 범위</h2>
            <p className="admin-settings-hint">
              표는 바로 저장됩니다. 행과 열 이름은 언어 탭마다 따로 입력합니다.
            </p>
            <CopyrightRulesEditor
              variant="model"
              initialRules={initialRules}
              initialColumns={initialColumns}
              initialValues={initialValues}
              locale={locale}
            />
          </section>
        </div>
      </div>
      <AdminSaveBar
        dirtyCount={dirty ? 1 : 0}
        busy={busy}
        onSave={() => handleSave().catch(() => {})}
      />
    </SaveStateContext.Provider>
  );
}
