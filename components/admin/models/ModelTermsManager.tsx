"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import AdminActionBar from "@/components/admin/AdminActionBar";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import RichTextEditor from "@/components/admin/RichTextEditor";
import CopyrightRulesEditor from "@/components/admin/notices/CopyrightRulesEditor";
import { SaveStateContext } from "@/components/admin/sample-blocks/save-state";
import { useDirtyGuard } from "@/lib/admin/useDirtyGuard";
import { useSaveIndicator } from "@/lib/admin/useSaveIndicator";
import { translateText } from "@/lib/i18n/translate-client";
import type { ModelTermsData } from "@/lib/models/queries";
import { createClient } from "@/lib/supabase/client";
import type {
  CopyrightColumn,
  CopyrightRule,
  CopyrightRuleValue,
  Language,
  ModelTermNotice,
} from "@/types/database";

import TermsPreview from "./preview-edit/TermsPreview";

// 모델 판매 관리 > 이용 규약 (모든 모델 공통, 커미션 공지와 별개).
//   - 공지 목록: 공지 관리의 "공지사항" 과 같은 리치 텍스트 에디터 (번호 목록 추가, 수정, 삭제, 순서는 에디터 안에서).
//     언어 탭별 1행. KO 저장 후 AI 번역 토글이 켜져 있으면 EN/JP 번역 제안 (공지 관리와 같은 흐름).
//   - 표: 공지 관리의 저작권 범위 편집기를 모델 표(model_copyright_*) 로 재사용. 라벨은 언어 탭별 직접 입력.
//     행과 열(추가, 삭제, 이름, 순서) 은 즉시 저장. O X 는 이 화면의 상태로 두고 저장 버튼으로 저장한다
//     (미리보기에서 바꾼 O X 와 같은 상태, 저장 전에는 DB 에 들어가지 않게).
//   - 미리보기: 모델 상세 하단 이용 규약 블록을 지금 편집 중인 내용으로 (preview-edit/TermsPreview).

function cellKey(ruleId: number, columnId: number) {
  return `${ruleId}:${columnId}`;
}

export default function ModelTermsManager({
  initialNotice,
  initialRules,
  initialColumns,
  initialValues,
  savedNotices,
  locale,
  aiTranslationEnabled,
}: {
  initialNotice: ModelTermNotice | null;
  /** 언어별 저장된 공지 목록 (미리보기에서 편집 화면 언어가 아닌 언어를 보여줄 때) */
  savedNotices: Record<Language, string>;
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
  const [previewOpen, setPreviewOpen] = useState(false);
  const rowIdRef = useRef<string | undefined>(initialNotice?.id);

  useEffect(() => {
    setDraft(baseline);
    rowIdRef.current = initialNotice?.id;
  }, [baseline, initialNotice?.id]);

  // 표의 행과 열 (편집기가 바꾸면 알려 준다) 과 O X. saved 는 DB 값, overrides 는 아직 저장하지 않은 값.
  const [shape, setShape] = useState<{ rules: CopyrightRule[]; columns: CopyrightColumn[] }>({
    rules: initialRules,
    columns: initialColumns,
  });
  const initialSaved = useMemo(() => {
    const m = new Map<string, boolean>();
    for (const v of initialValues) m.set(cellKey(v.rule_id, v.column_id), v.checked);
    return m;
  }, [initialValues]);
  const [saved, setSaved] = useState(initialSaved);
  // 키 문자열로 다시 나누지 않도록 원래 id 를 같이 둔다 (모델 표의 id 는 uuid).
  const [overrides, setOverrides] = useState<Map<string, CopyrightRuleValue>>(() => new Map());
  useEffect(() => setSaved(initialSaved), [initialSaved]);

  function isChecked(ruleId: number, columnId: number): boolean {
    const key = cellKey(ruleId, columnId);
    return overrides.get(key)?.checked ?? saved.get(key) ?? false;
  }

  function toggleCell(ruleId: number, columnId: number, next: boolean) {
    const key = cellKey(ruleId, columnId);
    setOverrides((prev) => {
      const m = new Map(prev);
      if (next === (saved.get(key) ?? false)) m.delete(key);
      else m.set(key, { rule_id: ruleId, column_id: columnId, checked: next });
      return m;
    });
  }

  // 저장할 칸: 저장된 값과 다르고, 행과 열이 아직 있는 칸 (지운 행, 열의 칸은 버린다).
  const ruleIds = new Set(shape.rules.map((r) => r.id));
  const columnIds = new Set(shape.columns.map((c) => c.id));
  const changedCells: CopyrightRuleValue[] = [];
  overrides.forEach((cell, key) => {
    if (!ruleIds.has(cell.rule_id) || !columnIds.has(cell.column_id)) return;
    if (cell.checked === (saved.get(key) ?? false)) return;
    changedCells.push(cell);
  });

  const noticeDirty = draft !== baseline;
  const dirtyCount = (noticeDirty ? 1 : 0) + changedCells.length;
  const dirty = dirtyCount > 0;
  useDirtyGuard(dirtyCount, handleSave);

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
    const cells = changedCells;
    try {
      if (noticeDirty) await persist(draft, locale);
      if (cells.length > 0) {
        const { error } = await createClient()
          .from("model_copyright_rule_values")
          .upsert(cells, { onConflict: "rule_id,column_id" });
        if (error) throw new Error(error.message);
        setSaved((prev) => {
          const m = new Map(prev);
          for (const c of cells) m.set(cellKey(c.rule_id, c.column_id), c.checked);
          return m;
        });
        setOverrides(new Map());
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "unknown error";
      console.error("[admin/model-terms] save failed:", msg);
      notifier.notifyError();
      setBusy(false);
      alert(`저장 중 오류가 발생했습니다.\n(${msg})`);
      throw e;
    }
    notifier.notifySaved();

    if (noticeDirty && locale === "ko" && aiTranslationEnabled) {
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

  // 미리보기에 넘길 언어별 이용 규약 (공개 상세의 getModelTerms 와 같은 모양).
  function previewData(lang: Language): ModelTermsData {
    const values: CopyrightRuleValue[] = [];
    for (const r of shape.rules) {
      for (const c of shape.columns) {
        values.push({ rule_id: r.id, column_id: c.id, checked: isChecked(r.id, c.id) });
      }
    }
    return {
      noticeHtml: lang === locale ? draft : savedNotices[lang] || savedNotices.ko,
      rules: [...shape.rules].sort((a, b) => a.order_num - b.order_num) as unknown as ModelTermsData["rules"],
      columns: [...shape.columns].sort((a, b) => a.order_num - b.order_num),
      values,
    };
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
              행과 열의 추가, 삭제, 이름, 순서는 바로 저장됩니다. O X 는 저장 버튼을 눌러야 저장됩니다.
              행과 열 이름은 언어 탭마다 따로 입력합니다.
            </p>
            <CopyrightRulesEditor
              variant="model"
              initialRules={initialRules}
              initialColumns={initialColumns}
              initialValues={initialValues}
              locale={locale}
              cells={{ isChecked, onToggle: toggleCell }}
              onShapeChange={setShape}
            />
          </section>
        </div>
      </div>
      <AdminActionBar
        status={
          busy ? (
            "저장 중..."
          ) : dirty ? (
            <span className="admin-action-bar-dirty">● 저장되지 않은 변경사항 {dirtyCount}개</span>
          ) : (
            "저장된 내용과 같습니다"
          )
        }
      >
        <button
          type="button"
          className="admin-action-btn"
          onClick={() => setPreviewOpen(true)}
          disabled={busy}
        >
          미리보기
        </button>
        <button
          type="button"
          className="admin-action-btn admin-action-btn-primary"
          onClick={() => handleSave().catch(() => {})}
          disabled={busy || !dirty}
        >
          {busy ? "저장 중..." : "저장"}
        </button>
      </AdminActionBar>

      {previewOpen && (
        <TermsPreview
          editorLocale={locale}
          getData={previewData}
          onToggleCell={toggleCell}
          dirty={dirty}
          busy={busy}
          canSave={!busy && dirty}
          onSave={() => handleSave().catch(() => {})}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </SaveStateContext.Provider>
  );
}
