"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import AdminActionBar from "@/components/admin/AdminActionBar";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import PublishToggle from "@/components/admin/PublishToggle";
import Segment from "@/components/admin/Segment";
import { useDirtyGuard } from "@/lib/admin/useDirtyGuard";
import { useSaveIndicator } from "@/lib/admin/useSaveIndicator";
import { translateText } from "@/lib/i18n/translate-client";
import type { SaleModel } from "@/lib/models/types";
import { deleteImage, extractStoragePath, uploadImage } from "@/lib/storage/upload";
import { createClient } from "@/lib/supabase/client";
import { splitLines } from "@/lib/utils/split-lines";
import { extractYouTubeVideoId } from "@/lib/utils/youtube";
import type { Language, SaleModelStatus } from "@/types/database";

import LineListEditor, { itemsToLines, linesToItems, type LineItem } from "./LineListEditor";
import ModelImagesField, { imageFromUrl, type ImageItem } from "./ModelImagesField";
import ModelPreview, { type ModelPreviewContext } from "./ModelPreview";
import PriceInput from "./PriceInput";
import type { EditableText, PreviewEditApi } from "./preview-edit/types";
import {
  CURRENCY,
  LANGS,
  LANG_LABEL,
  slugBase,
  uniqueSlug,
  type ModelGroup,
} from "./model-groups";

// 모델 등록 / 수정 화면.
//
// 구성: 구역 카드(기본 정보 / 가격 / 모델 소개 / 포함 파일과 포함 요소 / 이미지와 영상) + 하단 고정 작업 바(상태, 미리보기, 저장).
// - 이름, 소개, 포함 파일, 포함 요소: 현재 언어 탭 row 만 편집. KO 저장 후 AI 번역 토글이 켜져 있으면 EN/JP 번역 제안.
//   새 모델은 처음 저장할 때 입력한 언어의 텍스트를 세 언어 row 에 같이 넣어 두고, 번역이나 탭별 입력으로 바꾼다.
// - 포함 파일, 포함 요소: 항목 목록 편집기. DB 에는 지금처럼 줄바꿈으로 이은 텍스트로 저장 (빈 항목은 빠짐).
// - 가격: 언어별 3칸 (KO 원 / EN 달러 / JP 엔), KO 필수. 상태, 썸네일, 상세 이미지, 유튜브, 공개: 언어 공통.
// - 이미지: 고른 파일은 blob: 주소로만 보여주고 저장할 때 sale-models 버킷에 올린다.
//   DB 저장이 실패하면 이번에 올린 파일을 지우고, 성공한 뒤에만 빠진 이전 파일을 지운다.
//   그래서 미리보기나 취소로는 버킷에 파일이 남지 않는다.
// - 미리보기: 글자를 눌러 바로 고칠 수 있다 (preview-edit). 이 화면의 draft 를 그대로 고치므로 상태는 하나다.
//   미리보기 언어가 이 화면의 언어 탭과 다르면 그 언어의 글을 고치고, 저장할 때 바뀐 언어의 글도 같이 저장한다.

type TextDraft = EditableText;

type Draft = {
  text: Record<Language, TextDraft>;
  price: Record<Language, number | null>;
  status: SaleModelStatus;
  thumbnail: ImageItem | null;
  images: ImageItem[];
  youtube_url: string;
  is_published: boolean;
};

type FieldErrors = { name?: string; otherName?: string; priceKo?: string; youtube?: string };

// 빈 목록이면 바로 입력할 수 있게 빈 칸 하나.
function itemsOf(text: string): LineItem[] {
  const items = linesToItems(text);
  return items.length > 0 ? items : [{ id: crypto.randomUUID(), value: "" }];
}

function emptyText(): TextDraft {
  return { name: "", description: "", files: itemsOf(""), elements: itemsOf("") };
}

function isEmptyText(t: TextDraft): boolean {
  return (
    !t.name.trim() &&
    !t.description.trim() &&
    !itemsToLines(t.files) &&
    !itemsToLines(t.elements)
  );
}

function draftOf(model: ModelGroup | null): Draft {
  if (!model) {
    return {
      text: { ko: emptyText(), en: emptyText(), jp: emptyText() },
      price: { ko: null, en: null, jp: null },
      status: "on_sale",
      thumbnail: null,
      images: [],
      youtube_url: "",
      // 새 모델은 비공개로 시작 (내용 확인 후 공개).
      is_published: false,
    };
  }
  const text = {} as Record<Language, TextDraft>;
  for (const l of LANGS) {
    const t = model.text[l];
    text[l] = {
      name: t.name,
      description: t.description,
      files: itemsOf(t.included_files),
      elements: itemsOf(t.included_elements),
    };
  }
  return {
    text,
    price: { ...model.price },
    status: model.status,
    thumbnail: model.thumbnail_url ? imageFromUrl(model.thumbnail_url) : null,
    images: model.image_urls.map(imageFromUrl),
    youtube_url: model.youtube_url,
    is_published: model.is_published,
  };
}

// 변경 비교용. 항목 id 와 빈 항목은 빼고 저장될 모양으로.
function serialize(d: Draft): string {
  return JSON.stringify({
    text: LANGS.map((l) => [
      d.text[l].name.trim(),
      d.text[l].description.trim(),
      itemsToLines(d.text[l].files),
      itemsToLines(d.text[l].elements),
    ]),
    price: LANGS.map((l) => d.price[l]),
    status: d.status,
    thumbnail: d.thumbnail?.url ?? null,
    images: d.images.map((i) => i.url),
    youtube: d.youtube_url.trim(),
    published: d.is_published,
  });
}

type TextPayload = {
  name: string;
  description: string;
  included_files: string;
  included_elements: string;
};

function textPayload(t: TextDraft): TextPayload {
  return {
    name: t.name.trim(),
    description: t.description.trim(),
    included_files: itemsToLines(t.files),
    included_elements: itemsToLines(t.elements),
  };
}

const TEXT_CONTEXT: Record<keyof TextPayload, string> = {
  name: "판매용 Live2D 모델 이름",
  description: "판매용 Live2D 모델 소개",
  included_files:
    "판매용 Live2D 모델의 포함 파일 목록. 한 줄에 한 항목, 줄바꿈과 줄 수를 그대로 유지",
  included_elements:
    "판매용 Live2D 모델의 포함 요소 목록. 한 줄에 한 항목, 줄바꿈과 줄 수를 그대로 유지",
};
const LIST_FIELDS = new Set<keyof TextPayload>(["included_files", "included_elements"]);

// 목록 텍스트 번역. 번역 결과의 줄 수가 원문과 다르면 (항목이 합쳐지거나 나뉘면) 줄마다 따로 번역해
// EN/JP 탭에서도 같은 항목 수로 나뉘어 보이게 한다.
async function translateList(
  text: string,
  context: string,
): Promise<Record<"en" | "jp", string>> {
  const source = splitLines(text);
  const r = await translateText(source.join("\n"), ["en", "jp"], context);
  const out = {
    en: splitLines(r.translations.en ?? ""),
    jp: splitLines(r.translations.jp ?? ""),
  };
  if (out.en.length !== source.length || out.jp.length !== source.length) {
    const perLine = await Promise.all(
      source.map((line) => translateText(line, ["en", "jp"], `${context} (한 항목)`)),
    );
    for (const lang of ["en", "jp"] as const) {
      if (out[lang].length !== source.length) {
        out[lang] = perLine.map((p, i) =>
          (p.translations[lang] ?? source[i]).replace(/\s*\n\s*/g, " ").trim(),
        );
      }
    }
  }
  return { en: out.en.join("\n"), jp: out.jp.join("\n") };
}

export default function ModelEditor({
  model,
  locale,
  aiTranslationEnabled,
  previewContexts,
  nextOrder,
  onClose,
}: {
  model: ModelGroup | null;
  locale: Language;
  aiTranslationEnabled: boolean;
  previewContexts: Record<Language, ModelPreviewContext>;
  nextOrder: number;
  onClose: (saved: boolean) => void;
}) {
  const isNew = model === null;
  const { saveState, notifier } = useSaveIndicator();
  const initial = useMemo(() => draftOf(model), [model]);
  const initialKey = useMemo(() => serialize(initial), [initial]);
  const [draft, setDraft] = useState<Draft>(initial);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("저장 중...");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [previewOpen, setPreviewOpen] = useState(false);
  // 미리보기의 "이미지 구역으로 이동": 미리보기를 닫은 뒤 이미지 구역으로 스크롤.
  const [goToMedia, setGoToMedia] = useState(false);
  const mediaRef = useRef<HTMLElement>(null);
  // 새 모델은 저장 전에도 업로드 폴더가 필요해 translation_key 를 미리 정해 둔다.
  const keyRef = useRef<string>(model?.key ?? crypto.randomUUID());
  const nameRef = useRef<HTMLInputElement>(null);
  const priceKoRef = useRef<HTMLInputElement>(null);
  const youtubeRef = useRef<HTMLInputElement>(null);

  const dirty = serialize(draft) !== initialKey;
  useDirtyGuard(dirty ? 1 : 0, () => save());

  // 화면을 떠날 때 이번에 만든 blob: 미리보기 주소 정리.
  const blobUrls = useRef(new Set<string>());
  useEffect(() => {
    for (const item of [draft.thumbnail, ...draft.images]) {
      if (item?.file) blobUrls.current.add(item.url);
    }
  }, [draft.thumbnail, draft.images]);
  useEffect(() => {
    const urls = blobUrls.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const t = draft.text[locale];
  const idp = `model-${keyRef.current}`;
  const youtubeTrimmed = draft.youtube_url.trim();
  const youtubeId = youtubeTrimmed ? extractYouTubeVideoId(youtubeTrimmed) : null;

  useEffect(() => {
    if (!goToMedia || previewOpen) return;
    setGoToMedia(false);
    const el = mediaRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.focus({ preventScroll: true });
  }, [goToMedia, previewOpen]);

  // 저장하면 이 언어 row 에 들어갈 글. 새 모델은 따로 입력하지 않은 언어에 이 화면 언어의 글이 같이 들어간다.
  function textOf(d: Draft, lang: Language): TextDraft {
    if (isNew && lang !== locale && isEmptyText(d.text[lang])) return d.text[locale];
    return d.text[lang];
  }

  // 이 언어 row 에 글을 저장하는지 (이 화면 언어, 또는 미리보기에서 그 언어 글을 고친 경우).
  function writesText(lang: Language): boolean {
    if (lang === locale) return true;
    if (isNew) return !isEmptyText(draft.text[lang]);
    return (
      JSON.stringify(textPayload(draft.text[lang])) !==
      JSON.stringify(textPayload(initial.text[lang]))
    );
  }

  function updateText(lang: Language, patch: Partial<TextDraft>) {
    // 새 모델의 다른 언어를 처음 고치면 지금 보이는 글(이 화면 언어) 을 바탕으로 시작한다.
    setDraft((d) => ({
      ...d,
      text: { ...d.text, [lang]: { ...textOf(d, lang), ...patch } },
    }));
    if ("name" in patch) setErrors((e) => ({ ...e, name: undefined, otherName: undefined }));
  }

  function setText<K extends keyof TextDraft>(field: K, value: TextDraft[K]) {
    updateText(locale, { [field]: value } as Partial<TextDraft>);
  }

  function setPrice(lang: Language, value: number | null) {
    setDraft((d) => ({ ...d, price: { ...d.price, [lang]: value } }));
    if (lang === "ko") setErrors((e) => ({ ...e, priceKo: undefined }));
  }

  const editApi: PreviewEditApi = {
    getText: (lang) => textOf(draft, lang),
    getPrice: (lang) => draft.price[lang],
    status: draft.status,
    updateText,
    setPrice,
    toggleStatus: () =>
      setDraft((d) => ({ ...d, status: d.status === "on_sale" ? "sold_out" : "on_sale" })),
  };

  // 저장하면 이 내용이 들어갈 언어별 모델 (미리보기용).
  function previewModel(lang: Language): SaleModel {
    const p = textPayload(textOf(draft, lang));
    return {
      id: keyRef.current,
      slug: model?.slug ?? "preview",
      name: p.name,
      price: draft.price[lang] ?? 0,
      status: draft.status,
      thumbnail: draft.thumbnail?.url ?? null,
      images: draft.images.map((i) => i.url),
      youtube_url: youtubeId ? youtubeTrimmed : null,
      description: p.description,
      included_files: p.included_files,
      included_elements: p.included_elements,
      sort_order: 0,
      language: lang,
    };
  }

  // ─── 저장 ───────────────────────────────────────────────────────────
  function validate(): FieldErrors {
    const e: FieldErrors = {};
    if (!t.name.trim()) e.name = "모델 이름이 비어 있습니다.";
    const blank = LANGS.find(
      (l) => l !== locale && writesText(l) && !textOf(draft, l).name.trim(),
    );
    if (blank) {
      e.otherName = `${LANG_LABEL[blank]} 모델 이름이 비어 있습니다. 미리보기 언어 ${LANG_LABEL[blank]} 에서 입력할 수 있습니다.`;
    }
    if (draft.price.ko === null) e.priceKo = "원화 가격이 비어 있습니다.";
    if (youtubeTrimmed && !youtubeId) e.youtube = "유튜브 영상 주소가 올바르지 않습니다.";
    return e;
  }

  function focusFirstError(e: FieldErrors) {
    const target =
      e.name || e.otherName
      ? nameRef.current
      : e.priceKo
        ? priceKoRef.current
        : e.youtube
          ? youtubeRef.current
          : null;
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.focus({ preventScroll: true });
  }

  function sharedPayload(lang: Language, thumbnailUrl: string | null, imageUrls: string[]) {
    return {
      price: draft.price[lang] ?? 0,
      status: draft.status,
      thumbnail_url: thumbnailUrl,
      image_urls: imageUrls,
      youtube_url: youtubeTrimmed || null,
      is_published: draft.is_published,
    };
  }

  async function removeFiles(urls: string[]) {
    await Promise.all(
      urls.map((u) => {
        const path = extractStoragePath(u, "sale-models");
        return path ? deleteImage("sale-models", path) : Promise.resolve(true);
      }),
    );
  }

  // fromPreview: 미리보기 띠의 저장. 입력 오류는 미리보기 띠에 보여주고 편집 화면 칸으로 옮기지 않는다.
  async function save({ fromPreview = false }: { fromPreview?: boolean } = {}): Promise<void> {
    if (busy) return;
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length > 0) {
      if (!fromPreview) focusFirstError(e);
      throw new Error("invalid");
    }
    setBusy(true);
    notifier.notifySaving();
    const supabase = createClient();
    // 이번 저장에서 올린 파일. DB 저장이 실패하면 지운다 (어디에서도 쓰지 않으니까).
    const uploadedNow: string[] = [];

    let thumbnailUrl: string | null = null;
    let imageUrls: string[] = [];
    try {
      // 1) 새로 고른 이미지 업로드
      const locals = [draft.thumbnail, ...draft.images].filter(
        (i): i is ImageItem => !!i?.file,
      );
      if (locals.length > 0) setBusyLabel(`이미지 올리는 중 (${locals.length}장)...`);
      const uploaded = new Map<string, string>();
      const results = await Promise.all(
        locals.map(async (item) => {
          const r = await uploadImage(item.file as File, "sale-models", keyRef.current);
          if (r) {
            uploadedNow.push(r.url);
            uploaded.set(item.id, r.url);
          }
          return r;
        }),
      );
      const failed = locals.filter((_, i) => !results[i]);
      if (failed.length > 0) {
        throw new Error(
          `이미지 ${failed.length}장을 올리지 못했습니다. 파일 크기와 형식을 확인해야 합니다.\n(${failed
            .map((f) => f.file?.name)
            .join(", ")})`,
        );
      }
      const finalUrl = (item: ImageItem) => uploaded.get(item.id) ?? item.url;
      thumbnailUrl = draft.thumbnail ? finalUrl(draft.thumbnail) : null;
      imageUrls = draft.images.map(finalUrl);

      // 2) DB 저장
      setBusyLabel("저장 중...");
      if (!model) {
        const { data: slugRows, error: slugErr } = await supabase.from("sale_models").select("slug");
        if (slugErr) throw new Error(slugErr.message);
        const slug = uniqueSlug(slugBase(t.name), new Set((slugRows ?? []).map((r) => r.slug)));
        const { error } = await supabase.from("sale_models").insert(
          LANGS.map((lang) => ({
            translation_key: keyRef.current,
            language: lang,
            slug,
            // 따로 입력하지 않은 언어에는 이 화면 언어의 글을 같이 넣는다 (textOf).
            ...textPayload(textOf(draft, lang)),
            ...sharedPayload(lang, thumbnailUrl, imageUrls),
            order_num: nextOrder,
          })),
        );
        if (error) throw new Error(error.message);
      } else {
        for (const lang of LANGS) {
          const row = model.rows[lang];
          // 이 화면 언어와, 미리보기에서 고친 다른 언어의 글만 쓴다.
          const textPart = writesText(lang) ? textPayload(draft.text[lang]) : {};
          if (row) {
            const { error } = await supabase
              .from("sale_models")
              .update({ ...sharedPayload(lang, thumbnailUrl, imageUrls), ...textPart })
              .eq("id", row.id);
            if (error) throw new Error(error.message);
          } else {
            const { error } = await supabase.from("sale_models").insert({
              translation_key: model.key,
              language: lang,
              slug: model.slug,
              ...textPayload(draft.text[lang].name ? draft.text[lang] : t),
              ...sharedPayload(lang, thumbnailUrl, imageUrls),
              order_num: model.order_num,
            });
            if (error) throw new Error(error.message);
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "unknown error";
      console.error("[admin/sale-models] save failed:", msg);
      // 저장 실패: 이번에 올린 파일만 지운다. 원래 있던 파일은 그대로 (다시 저장 가능).
      await removeFiles(uploadedNow);
      notifier.notifyError();
      setBusy(false);
      setBusyLabel("저장 중...");
      alert(`저장하지 못했습니다.\n${msg}`);
      throw err;
    }

    // 3) DB 저장 성공 후에만: 빠진 이전 파일 삭제.
    const kept = new Set([thumbnailUrl, ...imageUrls].filter((u): u is string => !!u));
    const before = [initial.thumbnail?.url, ...initial.images.map((i) => i.url)].filter(
      (u): u is string => !!u,
    );
    await removeFiles(before.filter((u) => !kept.has(u)));
    notifier.notifySaved();

    const koChanged =
      isNew ||
      JSON.stringify(textPayload(initial.text.ko)) !== JSON.stringify(textPayload(draft.text.ko));
    if (locale === "ko" && aiTranslationEnabled && koChanged) {
      await offerTranslation();
    }
    setBusy(false);
    onClose(true);
  }

  async function offerTranslation() {
    const proceed = window.confirm(
      `이 모델의 영어/일본어 번역본도 만드시겠습니까?\n\n` +
        `기존 번역본을 덮어씁니다. AI 번역 비용이 발생합니다.\n\n` +
        `[확인] 예, 번역합니다\n[취소] 아니오, 한국어만`,
    );
    if (!proceed) return;
    setBusyLabel("번역 중...");
    notifier.notifySaving();
    const supabase = createClient();
    try {
      const ko = textPayload(draft.text.ko);
      const out: Record<"en" | "jp", Partial<TextPayload>> = { en: {}, jp: {} };
      for (const field of Object.keys(TEXT_CONTEXT) as (keyof TextPayload)[]) {
        if (!ko[field]) continue;
        if (LIST_FIELDS.has(field)) {
          const r = await translateList(ko[field], TEXT_CONTEXT[field]);
          out.en[field] = r.en;
          out.jp[field] = r.jp;
        } else {
          const r = await translateText(ko[field], ["en", "jp"], TEXT_CONTEXT[field]);
          out.en[field] = r.translations.en;
          out.jp[field] = r.translations.jp;
        }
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
      alert("영어/일본어 번역본을 저장했습니다.");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "unknown error";
      console.error("[admin/sale-models] translation failed:", msg);
      notifier.notifyError();
      alert(`번역에 실패했습니다. 한국어는 그대로 저장되었습니다.\n(${msg})`);
    }
  }

  function cancel() {
    if (busy) return;
    if (dirty && !window.confirm("저장하지 않은 변경사항이 있습니다. 버리고 목록으로 이동하시겠습니까?")) {
      return;
    }
    // 새 이미지는 아직 올리지 않았으니 버킷에서 지울 것도 없다.
    onClose(false);
  }

  const status = busy
    ? busyLabel
    : saveState === "error"
      ? "저장하지 못했습니다"
      : dirty
        ? "● 저장되지 않은 변경사항"
        : isNew
          ? "새 모델 (아직 저장 전)"
          : "저장된 내용과 같습니다";

  return (
    <div className="admin-model-editor">
      <div className="admin-main-card admin-edit-head">
        <button type="button" className="admin-model-back" onClick={cancel}>
          ← 모델 목록으로
        </button>
        <AdminPageHeader
          title={isNew ? "새 모델 등록" : "모델 수정"}
          sub={
            isNew
              ? "처음 저장할 때 이 언어 내용이 세 언어에 함께 들어갑니다."
              : "글은 현재 언어 탭만 바뀌고, 가격 외 나머지는 모든 언어 공통입니다."
          }
          locale={locale}
        />
        {model && <p className="admin-settings-hint admin-model-slug">주소: /models/{model.slug}</p>}
      </div>

      <section className="admin-edit-card" aria-labelledby={`${idp}-sec-basic`}>
        <h2 id={`${idp}-sec-basic`} className="admin-edit-card-title">
          기본 정보
        </h2>
        <div className="admin-settings-field">
          <label htmlFor={`${idp}-name`} className="admin-settings-label">
            모델 이름 <span className="admin-required">필수</span>
          </label>
          <input
            ref={nameRef}
            id={`${idp}-name`}
            type="text"
            className={`admin-form-input${errors.name ? " is-invalid" : ""}`}
            value={t.name}
            aria-invalid={!!errors.name || undefined}
            aria-describedby={errors.name || errors.otherName ? `${idp}-name-err` : undefined}
            onChange={(e) => setText("name", e.target.value)}
          />
          {(errors.name || errors.otherName) && (
            <p id={`${idp}-name-err`} className="admin-field-error">
              {errors.name ?? errors.otherName}
            </p>
          )}
        </div>
        <div className="admin-edit-row">
          <div className="admin-settings-field">
            <span className="admin-settings-label">판매 상태</span>
            <Segment
              label="판매 상태"
              value={draft.status}
              options={[
                { value: "on_sale", label: "판매중" },
                { value: "sold_out", label: "판매완료" },
              ]}
              onChange={(status) => setDraft((d) => ({ ...d, status }))}
              disabled={busy}
            />
          </div>
          <div className="admin-settings-field">
            <span className="admin-settings-label">공개</span>
            <PublishToggle
              checked={draft.is_published}
              onChange={(next) => setDraft((d) => ({ ...d, is_published: next }))}
              disabled={busy}
              name={t.name || "이 모델"}
            />
          </div>
        </div>
      </section>

      <section className="admin-edit-card" aria-labelledby={`${idp}-sec-price`}>
        <h2 id={`${idp}-sec-price`} className="admin-edit-card-title">
          가격
        </h2>
        <p className="admin-settings-hint">원화는 필수입니다. 달러, 엔을 비우면 0 으로 저장됩니다.</p>
        <div className="admin-price-row">
          {LANGS.map((lang) => (
            <div key={lang} className="admin-price-cell">
              <span className="admin-collab-amount-lang">
                {LANG_LABEL[lang]}
                {lang === "ko" && <span className="admin-required">필수</span>}
              </span>
              <PriceInput
                ref={lang === "ko" ? priceKoRef : undefined}
                id={`${idp}-price-${lang}`}
                symbol={CURRENCY[lang]}
                value={draft.price[lang]}
                onChange={(v) => setPrice(lang, v)}
                label={`${LANG_LABEL[lang]} 가격`}
                invalid={lang === "ko" && !!errors.priceKo}
                describedBy={lang === "ko" && errors.priceKo ? `${idp}-price-err` : undefined}
              />
            </div>
          ))}
        </div>
        {errors.priceKo && (
          <p id={`${idp}-price-err`} className="admin-field-error">
            {errors.priceKo}
          </p>
        )}
      </section>

      <section className="admin-edit-card" aria-labelledby={`${idp}-sec-desc`}>
        <h2 id={`${idp}-sec-desc`} className="admin-edit-card-title">
          <label htmlFor={`${idp}-desc`}>모델 소개</label>
        </h2>
        <textarea
          id={`${idp}-desc`}
          className="admin-form-input admin-settings-textarea"
          rows={5}
          value={t.description}
          onChange={(e) => setText("description", e.target.value)}
        />
      </section>

      <section className="admin-edit-card" aria-labelledby={`${idp}-sec-incl`}>
        <h2 id={`${idp}-sec-incl`} className="admin-edit-card-title">
          포함 파일과 포함 요소
        </h2>
        <p className="admin-settings-hint">
          Enter 로 다음 항목을 만듭니다. 여러 줄을 붙여넣으면 항목별로 나뉩니다.
        </p>
        <div className="admin-edit-two">
          <div className="admin-settings-field">
            <span className="admin-settings-label">포함 파일</span>
            <LineListEditor
              id={`${idp}-files`}
              items={t.files}
              onChange={(items) => setText("files", items)}
              placeholder="예: moc3 모델 파일"
            />
          </div>
          <div className="admin-settings-field">
            <span className="admin-settings-label">포함 요소</span>
            <LineListEditor
              id={`${idp}-elements`}
              items={t.elements}
              onChange={(items) => setText("elements", items)}
              placeholder="예: 표정 8종"
            />
          </div>
        </div>
      </section>

      <section
        ref={mediaRef}
        tabIndex={-1}
        className="admin-edit-card"
        aria-labelledby={`${idp}-sec-media`}
      >
        <h2 id={`${idp}-sec-media`} className="admin-edit-card-title">
          이미지와 영상
        </h2>
        <ModelImagesField
          thumbnail={draft.thumbnail}
          images={draft.images}
          disabled={busy}
          onThumbnailChange={(thumbnail) => setDraft((d) => ({ ...d, thumbnail }))}
          onImagesChange={(images) => setDraft((d) => ({ ...d, images }))}
        />
        <div className="admin-settings-field">
          <label htmlFor={`${idp}-yt`} className="admin-settings-label">
            유튜브 링크 <span className="admin-optional">선택</span>
          </label>
          <input
            ref={youtubeRef}
            id={`${idp}-yt`}
            type="url"
            className={`admin-form-input${errors.youtube ? " is-invalid" : ""}`}
            value={draft.youtube_url}
            placeholder="https://www.youtube.com/watch?v=..."
            aria-invalid={!!errors.youtube || undefined}
            aria-describedby={`${idp}-yt-status`}
            onChange={(e) => {
              setDraft((d) => ({ ...d, youtube_url: e.target.value }));
              setErrors((er) => ({ ...er, youtube: undefined }));
            }}
          />
          <div id={`${idp}-yt-status`} aria-live="polite">
            {youtubeId ? (
              <div className="admin-yt-check">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`https://i.ytimg.com/vi/${youtubeId}/mqdefault.jpg`} alt="" />
                <span>이 영상이 상세 페이지 맨 위에 표시됩니다.</span>
              </div>
            ) : youtubeTrimmed ? (
              <p className={errors.youtube ? "admin-field-error" : "admin-field-warn"}>
                유튜브 영상 주소가 아닙니다. 예: https://www.youtube.com/watch?v=...
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <AdminActionBar
        status={
          <span className={dirty && !busy ? "admin-action-bar-dirty" : undefined}>{status}</span>
        }
      >
        <button type="button" className="admin-action-btn" onClick={cancel} disabled={busy}>
          목록으로
        </button>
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
          onClick={() => save().catch(() => {})}
          disabled={busy || (!isNew && !dirty)}
        >
          {busy ? busyLabel : isNew ? "등록" : "저장"}
        </button>
      </AdminActionBar>

      {previewOpen && (
        <ModelPreview
          initialLocale={locale}
          editorLocale={locale}
          getModel={previewModel}
          contexts={previewContexts}
          edit={editApi}
          isNew={isNew}
          dirty={dirty}
          busy={busy}
          busyLabel={busyLabel}
          canSave={!busy && (isNew || dirty)}
          errors={Object.values(errors).filter((m): m is string => !!m)}
          onSave={() => save({ fromPreview: true }).catch(() => {})}
          onGoToImages={() => {
            setPreviewOpen(false);
            setGoToMedia(true);
          }}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </div>
  );
}
