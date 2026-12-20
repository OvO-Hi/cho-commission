"use client";

import { useMemo, useRef, useState, type ChangeEvent } from "react";

import { useDirtyGuard } from "@/lib/admin/useDirtyGuard";
import { useSaveIndicator } from "@/lib/admin/useSaveIndicator";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import PublishToggle from "@/components/admin/PublishToggle";
import { translateText } from "@/lib/i18n/translate-client";
import {
  deleteImage,
  extractStoragePath,
  uploadImage,
} from "@/lib/storage/upload";
import { createClient } from "@/lib/supabase/client";
import { extractYouTubeVideoId } from "@/lib/utils/youtube";
import type { Language, SaleModelStatus } from "@/types/database";

import {
  CURRENCY,
  LANGS,
  LANG_LABEL,
  slugBase,
  uniqueSlug,
  type ModelGroup,
  type ModelText,
} from "./model-groups";

// 모델 등록 / 수정 화면.
//
// - 이름, 소개, 포함 파일, 포함 요소: 현재 언어 탭 row 만 편집. KO 저장 후 AI 번역 토글이 켜져 있으면 EN/JP 번역 제안.
//   새 모델은 처음 저장할 때 입력한 언어의 텍스트를 세 언어 row 에 같이 넣어 두고, 번역이나 탭별 입력으로 바꾼다.
// - 가격: 언어별 3칸 (KO 원 / EN 달러 / JP 엔). 상태, 썸네일, 상세 이미지, 유튜브, 공개: 언어 공통.
// - 이미지: 고르는 즉시 sale-models 버킷에 업로드해 미리보기. DB 저장이 성공한 뒤에만 빠진 이전 파일을 지운다.
//   저장하지 않고 나가면 이번에 올린 파일만 지운다 (기존 파일은 그대로).

const EMPTY_TEXT: ModelText = {
  name: "",
  description: "",
  included_files: "",
  included_elements: "",
};

type Draft = {
  text: Record<Language, ModelText>;
  price: Record<Language, number>;
  status: SaleModelStatus;
  thumbnail_url: string | null;
  image_urls: string[];
  youtube_url: string;
  is_published: boolean;
};

function draftOf(model: ModelGroup | null): Draft {
  if (!model) {
    return {
      text: { ko: { ...EMPTY_TEXT }, en: { ...EMPTY_TEXT }, jp: { ...EMPTY_TEXT } },
      price: { ko: 0, en: 0, jp: 0 },
      status: "on_sale",
      thumbnail_url: null,
      image_urls: [],
      youtube_url: "",
      // 새 모델은 비공개로 시작 (내용 확인 후 목록에서 공개).
      is_published: false,
    };
  }
  return {
    text: model.text,
    price: model.price,
    status: model.status,
    thumbnail_url: model.thumbnail_url,
    image_urls: model.image_urls,
    youtube_url: model.youtube_url,
    is_published: model.is_published,
  };
}

const TEXT_CONTEXT: Record<keyof ModelText, string> = {
  name: "판매용 Live2D 모델 이름",
  description: "판매용 Live2D 모델 소개",
  included_files:
    "판매용 Live2D 모델의 포함 파일 목록. 한 줄에 한 항목, 줄바꿈과 줄 수를 그대로 유지",
  included_elements:
    "판매용 Live2D 모델의 포함 요소 목록. 한 줄에 한 항목, 줄바꿈과 줄 수를 그대로 유지",
};

export default function ModelEditor({
  model,
  locale,
  aiTranslationEnabled,
  nextOrder,
  onClose,
}: {
  model: ModelGroup | null;
  locale: Language;
  aiTranslationEnabled: boolean;
  nextOrder: number;
  onClose: (saved: boolean) => void;
}) {
  const isNew = model === null;
  const { saveState, notifier } = useSaveIndicator();
  const initial = useMemo(() => draftOf(model), [model]);
  const [draft, setDraft] = useState<Draft>(initial);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  // 이번 편집에서 새로 업로드한 파일 URL. 저장 안 하고 나가거나 저장 전에 빼면 지운다.
  const sessionUploads = useRef<Set<string>>(new Set());
  // 새 모델은 저장 전에도 업로드 폴더가 필요해 translation_key 를 미리 정해 둔다.
  const keyRef = useRef<string>(model?.key ?? crypto.randomUUID());
  const thumbInputRef = useRef<HTMLInputElement>(null);
  const imagesInputRef = useRef<HTMLInputElement>(null);

  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  useDirtyGuard(dirty ? 1 : 0, () => save());

  const t = draft.text[locale];
  const idp = `model-${keyRef.current}`;

  function setText(field: keyof ModelText, value: string) {
    setDraft((d) => ({
      ...d,
      text: { ...d.text, [locale]: { ...d.text[locale], [field]: value } },
    }));
  }

  // ─── 이미지 ─────────────────────────────────────────────────────────
  async function uploadFiles(files: File[]): Promise<string[]> {
    const accepted = files.filter((f) => f.type.startsWith("image/"));
    if (accepted.length < files.length) {
      alert("이미지 파일만 올릴 수 있어요.");
    }
    if (accepted.length === 0) return [];
    setUploading(true);
    const results = await Promise.all(
      accepted.map((f) => uploadImage(f, "sale-models", keyRef.current)),
    );
    setUploading(false);
    const urls: string[] = [];
    for (const r of results) {
      if (r) {
        sessionUploads.current.add(r.url);
        urls.push(r.url);
      }
    }
    if (urls.length < accepted.length) {
      alert("일부 이미지 업로드에 실패했어요. 파일 크기와 형식을 확인해 주세요.");
    }
    return urls;
  }

  async function handleThumbSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const [url] = await uploadFiles([file]);
    if (url) setDraft((d) => ({ ...d, thumbnail_url: url }));
  }

  async function handleImagesSelect(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    const urls = await uploadFiles(files);
    if (urls.length > 0) {
      setDraft((d) => ({ ...d, image_urls: [...d.image_urls, ...urls] }));
    }
  }

  function moveImage(index: number, dir: -1 | 1) {
    setDraft((d) => {
      const next = [...d.image_urls];
      const target = index + dir;
      if (target < 0 || target >= next.length) return d;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...d, image_urls: next };
    });
  }

  function removeImage(index: number) {
    setDraft((d) => ({
      ...d,
      image_urls: d.image_urls.filter((_, i) => i !== index),
    }));
  }

  // 지정한 URL 들의 스토리지 파일 삭제. 조용히 실패 (기존 업로드 정리와 같은 정책).
  async function removeFiles(urls: string[]) {
    await Promise.all(
      urls.map((u) => {
        const path = extractStoragePath(u, "sale-models");
        return path ? deleteImage("sale-models", path) : Promise.resolve(true);
      }),
    );
  }

  // ─── 저장 ───────────────────────────────────────────────────────────
  function validate(): string | null {
    if (!t.name.trim()) return "모델 이름을 입력해 주세요.";
    if (LANGS.some((l) => !Number.isFinite(draft.price[l]) || draft.price[l] < 0)) {
      return "가격은 0 이상으로 입력해 주세요.";
    }
    if (draft.youtube_url.trim() && !extractYouTubeVideoId(draft.youtube_url.trim())) {
      return "유튜브 링크를 확인해 주세요. (예: https://www.youtube.com/watch?v=...)";
    }
    return null;
  }

  function sharedPayload(lang: Language) {
    return {
      price: Math.round(draft.price[lang]),
      status: draft.status,
      thumbnail_url: draft.thumbnail_url,
      image_urls: draft.image_urls,
      youtube_url: draft.youtube_url.trim() || null,
      is_published: draft.is_published,
    };
  }

  function textPayload(text: ModelText) {
    return {
      name: text.name.trim(),
      description: text.description.trim(),
      included_files: text.included_files.trim(),
      included_elements: text.included_elements.trim(),
    };
  }

  async function save(): Promise<void> {
    if (busy) return;
    const invalid = validate();
    if (invalid) {
      alert(invalid);
      throw new Error(invalid);
    }
    setBusy(true);
    notifier.notifySaving();
    const supabase = createClient();
    try {
      if (!model) {
        // slug: 이름으로 만들고 DB 에 있는 slug 와 겹치지 않게.
        const { data: slugRows, error: slugErr } = await supabase
          .from("sale_models")
          .select("slug");
        if (slugErr) throw new Error(slugErr.message);
        const slug = uniqueSlug(
          slugBase(t.name),
          new Set((slugRows ?? []).map((r) => r.slug)),
        );
        const { error } = await supabase.from("sale_models").insert(
          LANGS.map((lang) => ({
            translation_key: keyRef.current,
            language: lang,
            slug,
            // 처음엔 입력한 언어의 텍스트를 세 언어에 같이 넣는다.
            ...textPayload(t),
            ...sharedPayload(lang),
            order_num: nextOrder,
          })),
        );
        if (error) throw new Error(error.message);
      } else {
        for (const lang of LANGS) {
          const row = model.rows[lang];
          const textPart = lang === locale ? textPayload(t) : {};
          if (row) {
            const { error } = await supabase
              .from("sale_models")
              .update({ ...sharedPayload(lang), ...textPart })
              .eq("id", row.id);
            if (error) throw new Error(error.message);
          } else {
            const { error } = await supabase.from("sale_models").insert({
              translation_key: model.key,
              language: lang,
              slug: model.slug,
              ...textPayload(draft.text[lang].name ? draft.text[lang] : t),
              ...sharedPayload(lang),
              order_num: model.order_num,
            });
            if (error) throw new Error(error.message);
          }
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "unknown error";
      console.error("[admin/sale-models] save failed:", msg);
      notifier.notifyError();
      setBusy(false);
      // 저장 실패: 파일은 하나도 지우지 않는다 (다시 저장 가능).
      alert(`저장 중 오류가 발생했어요.\n(${msg})`);
      throw e;
    }

    // DB 저장 성공 후에만: 빠진 이전 파일 + 이번에 올렸다가 뺀 파일 삭제.
    const kept = new Set(
      [draft.thumbnail_url, ...draft.image_urls].filter((u): u is string => !!u),
    );
    const before = [initial.thumbnail_url, ...initial.image_urls].filter(
      (u): u is string => !!u,
    );
    const orphaned = [
      ...before.filter((u) => !kept.has(u)),
      ...Array.from(sessionUploads.current).filter((u) => !kept.has(u)),
    ];
    await removeFiles(Array.from(new Set(orphaned)));
    sessionUploads.current.clear();
    notifier.notifySaved();

    const koChanged =
      isNew ||
      JSON.stringify(initial.text.ko) !== JSON.stringify(draft.text.ko);
    if (locale === "ko" && aiTranslationEnabled && koChanged) {
      await offerTranslation();
    }
    setBusy(false);
    onClose(true);
  }

  async function offerTranslation() {
    const proceed = window.confirm(
      `이 모델의 영어/일본어 번역본도 만드시겠어요?\n\n` +
        `기존 번역본을 덮어씁니다. AI 번역 비용이 발생합니다.\n\n` +
        `[확인] 예, 번역할게요\n[취소] 아니오, 한국어만`,
    );
    if (!proceed) return;
    notifier.notifySaving();
    const supabase = createClient();
    try {
      const ko = textPayload(draft.text.ko);
      const out: Record<"en" | "jp", Partial<ModelText>> = { en: {}, jp: {} };
      for (const field of Object.keys(TEXT_CONTEXT) as (keyof ModelText)[]) {
        if (!ko[field]) continue;
        const r = await translateText(ko[field], ["en", "jp"], TEXT_CONTEXT[field]);
        out.en[field] = r.translations.en;
        out.jp[field] = r.translations.jp;
      }
      for (const lang of ["en", "jp"] as const) {
        const { error } = await supabase
          .from("sale_models")
          .update(out[lang])
          .eq("translation_key", keyRef.current)
          .eq("language", lang);
        if (error) throw new Error(error.message);
      }
      notifier.notifySaved();
      alert("영어/일본어 번역본이 저장됐어요.");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "unknown error";
      console.error("[admin/sale-models] translation failed:", msg);
      notifier.notifyError();
      alert(`번역에 실패했어요. 한국어는 그대로 저장됐어요.\n(${msg})`);
    }
  }

  async function cancel() {
    if (busy || uploading) return;
    if (dirty && !window.confirm("저장하지 않은 변경사항이 있어요. 버리고 목록으로 갈까요?")) {
      return;
    }
    // 저장하지 않았으니 이번에 올린 파일만 정리.
    await removeFiles(Array.from(sessionUploads.current));
    sessionUploads.current.clear();
    onClose(false);
  }

  return (
    <div className="admin-main-card admin-model-editor">
      <button type="button" className="admin-model-back" onClick={cancel}>
        ← 모델 목록으로
      </button>
      <AdminPageHeader
        title={isNew ? "새 모델 등록" : "모델 수정"}
        sub={
          isNew
            ? "처음 저장할 때 입력한 언어의 내용이 KO/EN/JP 에 같이 들어가요. 저장 후 각 언어 탭에서 고치거나 AI 번역을 쓸 수 있어요."
            : "이름과 소개, 포함 파일, 포함 요소는 현재 언어 탭의 내용만 바뀌어요. 가격과 이미지, 상태는 모든 언어에 공통이에요."
        }
        locale={locale}
        saveState={saveState}
      />
      {model && (
        <p className="admin-settings-hint admin-model-slug">
          주소: /models/{model.slug}
        </p>
      )}

      <div className="admin-settings-fields">
        <Field id={`${idp}-name`} label="모델 이름">
          <input
            id={`${idp}-name`}
            type="text"
            className="admin-form-input"
            value={t.name}
            onChange={(e) => setText("name", e.target.value)}
          />
        </Field>

        <fieldset className="admin-settings-field admin-model-prices">
          <legend className="admin-settings-label">가격 (언어별)</legend>
          <p className="admin-settings-hint">
            각 언어 페이지에 그 통화로 표시돼요. 비워 두면 0 으로 저장돼요.
          </p>
          <div className="admin-collab-amounts">
            {LANGS.map((lang) => (
              <label key={lang} className="admin-collab-amount">
                <span className="admin-collab-amount-lang">{LANG_LABEL[lang]}</span>
                <span aria-hidden="true">{CURRENCY[lang]}</span>
                <input
                  type="number"
                  className="admin-form-input"
                  min={0}
                  step={lang === "en" ? 1 : 1000}
                  value={draft.price[lang]}
                  aria-label={`${LANG_LABEL[lang]} 가격`}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      price: {
                        ...d.price,
                        [lang]: e.target.value === "" ? 0 : Number(e.target.value),
                      },
                    }))
                  }
                />
              </label>
            ))}
          </div>
        </fieldset>

        <div className="admin-model-row2">
          <Field id={`${idp}-status`} label="판매 상태">
            <select
              id={`${idp}-status`}
              className="admin-form-input"
              value={draft.status}
              onChange={(e) =>
                setDraft((d) => ({ ...d, status: e.target.value as SaleModelStatus }))
              }
            >
              <option value="on_sale">판매중</option>
              <option value="sold_out">판매완료</option>
            </select>
          </Field>
          <div className="admin-settings-field">
            <span className="admin-settings-label">모델 판매 페이지 공개</span>
            <PublishToggle
              checked={draft.is_published}
              onChange={(next) => setDraft((d) => ({ ...d, is_published: next }))}
              disabled={busy}
              name={t.name || "이 모델"}
            />
          </div>
        </div>

        <Field id={`${idp}-desc`} label="모델 소개">
          <textarea
            id={`${idp}-desc`}
            className="admin-form-input admin-settings-textarea"
            rows={4}
            value={t.description}
            onChange={(e) => setText("description", e.target.value)}
          />
        </Field>

        <Field
          id={`${idp}-files`}
          label="포함 파일"
          hint="한 줄에 한 항목씩 입력해 주세요. 상세 페이지에 목록으로 보여요."
        >
          <textarea
            id={`${idp}-files`}
            className="admin-form-input admin-settings-textarea"
            rows={4}
            value={t.included_files}
            placeholder={"moc3 모델 파일\n텍스처 PNG (4096px)"}
            onChange={(e) => setText("included_files", e.target.value)}
          />
        </Field>

        <Field
          id={`${idp}-elements`}
          label="포함 요소"
          hint="한 줄에 한 항목씩 입력해 주세요. 상세 페이지에 목록으로 보여요."
        >
          <textarea
            id={`${idp}-elements`}
            className="admin-form-input admin-settings-textarea"
            rows={4}
            value={t.included_elements}
            placeholder={"표정 8종\n손 동작 2종"}
            onChange={(e) => setText("included_elements", e.target.value)}
          />
        </Field>

        <Field
          id={`${idp}-yt`}
          label="유튜브 링크 (선택)"
          hint="입력하면 상세 페이지 이미지 위에 영상이 보여요."
        >
          <input
            id={`${idp}-yt`}
            type="url"
            className="admin-form-input"
            value={draft.youtube_url}
            placeholder="https://www.youtube.com/watch?v=..."
            onChange={(e) => setDraft((d) => ({ ...d, youtube_url: e.target.value }))}
          />
        </Field>

        <div className="admin-settings-field">
          <span className="admin-settings-label">썸네일</span>
          <p className="admin-settings-hint">
            목록 카드에 정사각형으로 보여요. 없으면 첫 번째 상세 이미지를 써요.
          </p>
          <div className="admin-model-thumb-edit">
            <div className="admin-models-thumb admin-models-thumb-lg">
              {draft.thumbnail_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={draft.thumbnail_url} alt="썸네일 미리보기" />
              ) : (
                <span aria-hidden="true">No image</span>
              )}
            </div>
            <div className="admin-model-thumb-actions">
              <input
                ref={thumbInputRef}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={handleThumbSelect}
              />
              <button
                type="button"
                className="admin-action-btn"
                onClick={() => thumbInputRef.current?.click()}
                disabled={uploading || busy}
              >
                {draft.thumbnail_url ? "썸네일 교체" : "썸네일 업로드"}
              </button>
              {draft.thumbnail_url && (
                <button
                  type="button"
                  className="admin-action-btn"
                  onClick={() => setDraft((d) => ({ ...d, thumbnail_url: null }))}
                  disabled={uploading || busy}
                >
                  썸네일 빼기
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="admin-settings-field">
          <span className="admin-settings-label">상세 이미지</span>
          <p className="admin-settings-hint">
            상세 페이지 갤러리에 이 순서대로 보여요. 화살표로 순서를 바꿀 수 있어요.
          </p>
          <ol className="admin-model-images">
            {draft.image_urls.map((url, i) => (
              <li key={url} className="admin-model-image">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={`상세 이미지 ${i + 1}`} />
                <div className="admin-model-image-actions">
                  <button
                    type="button"
                    onClick={() => moveImage(i, -1)}
                    disabled={i === 0 || busy}
                    aria-label={`${i + 1}번 이미지를 앞으로`}
                  >
                    ←
                  </button>
                  <span>{i + 1}</span>
                  <button
                    type="button"
                    onClick={() => moveImage(i, 1)}
                    disabled={i === draft.image_urls.length - 1 || busy}
                    aria-label={`${i + 1}번 이미지를 뒤로`}
                  >
                    →
                  </button>
                  <button
                    type="button"
                    className="admin-model-image-remove"
                    onClick={() => removeImage(i)}
                    disabled={busy}
                    aria-label={`${i + 1}번 이미지 빼기`}
                  >
                    ✕
                  </button>
                </div>
              </li>
            ))}
          </ol>
          <input
            ref={imagesInputRef}
            type="file"
            accept="image/*"
            multiple
            style={{ display: "none" }}
            onChange={handleImagesSelect}
          />
          <button
            type="button"
            className="admin-pricing-add-btn"
            onClick={() => imagesInputRef.current?.click()}
            disabled={uploading || busy}
          >
            {uploading ? "업로드 중..." : "+ 상세 이미지 추가"}
          </button>
        </div>
      </div>

      <div className="admin-settings-footer">
        {/* 이 화면은 공개 여부를 포함해 모든 항목을 아래 버튼으로 한 번에 저장한다. */}
        {dirty && !busy && (
          <span className="admin-model-dirty" role="status">
            ● 저장되지 않은 변경사항
          </span>
        )}
        <button
          type="button"
          className="admin-action-btn"
          onClick={cancel}
          disabled={busy || uploading}
        >
          취소
        </button>
        <button
          type="button"
          className="admin-action-btn admin-action-btn-primary"
          onClick={() => save().catch(() => {})}
          disabled={busy || uploading || (!isNew && !dirty)}
        >
          {busy ? "저장 중..." : isNew ? "모델 등록" : "변경사항 저장"}
        </button>
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="admin-settings-field">
      <label htmlFor={id} className="admin-settings-label">
        {label}
      </label>
      {hint && <p className="admin-settings-hint">{hint}</p>}
      {children}
    </div>
  );
}
