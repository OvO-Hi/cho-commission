"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import AdminSelect from "@/components/admin/AdminSelect";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminActionBar from "@/components/admin/AdminActionBar";
import PriceInput from "@/components/admin/models/PriceInput";
import ConfirmDeleteDialog from "@/components/admin/ConfirmDeleteDialog";
import DeleteIconButton from "@/components/admin/DeleteIconButton";
import PublishToggle from "@/components/admin/PublishToggle";
import CollabPreview, {
  type CollabTextField,
} from "@/components/admin/collab/preview/CollabPreview";
import { useDirtyGuard } from "@/lib/admin/useDirtyGuard";
import { useSaveIndicator } from "@/lib/admin/useSaveIndicator";
import { translateText } from "@/lib/i18n/translate-client";
import type { CollabArtist } from "@/lib/collab/types";
import type { Live2DPricing } from "@/lib/live2d/pricing";
import { createClient } from "@/lib/supabase/client";
import type {
  CollabArtistRow,
  CollabDiscountType,
  Language,
} from "@/types/database";

// 협업 작가 관리.
//
// 저장 구조: 언어별 row + translation_key (마이그레이션 010). 한 작가 = 같은 translation_key 의 ko/en/jp 3행.
//   - 분류 / 이름 / 설명: 현재 탭(언어) row 만 편집. KO 저장 후 AI 번역 토글이 켜져 있으면 EN/JP 번역 제안.
//   - 할인 방식 / 링크 / 공개 / 순서: 언어 공통. 저장할 때 3행에 같이 쓴다.
//   - 할인 값: percent 면 숫자 하나(3행 같은 값), fixed 면 언어별 금액 3칸.
// 텍스트와 할인 입력은 하단 저장 바로 한 번에 저장, 공개 토글과 순서 변경은 즉시 저장 (가격 관리와 같은 방식).
// 미리보기(preview/CollabPreview): 공개 Live2D 페이지의 협업 작가 코너 + 가격표를 이 화면의 상태(artists) 로 그린다.
//   미리보기에서 고친 글, 할인 값, 할인 방식도 같은 상태라 저장 바(또는 미리보기의 저장) 로 함께 저장된다.

const LANGS: Language[] = ["ko", "en", "jp"];
const LANG_LABEL: Record<Language, string> = { ko: "KO", en: "EN", jp: "JP" };
const CURRENCY: Record<Language, string> = { ko: "₩", en: "$", jp: "¥" };

type Draft = {
  category: string;
  title: string;
  description: string;
};

type Artist = {
  key: string; // translation_key
  rows: Partial<Record<Language, CollabArtistRow>>;
  // 언어별 텍스트 (편집 중 값)
  text: Record<Language, Draft>;
  discount_type: CollabDiscountType;
  // 언어별 할인 값. percent 면 세 칸이 같은 값.
  values: Record<Language, number>;
  link_url: string;
  is_published: boolean;
  order_num: number;
};

function buildArtists(rows: CollabArtistRow[]): Artist[] {
  const byKey = new Map<string, CollabArtistRow[]>();
  for (const r of rows) {
    const list = byKey.get(r.translation_key) ?? [];
    list.push(r);
    byKey.set(r.translation_key, list);
  }
  const artists: Artist[] = [];
  byKey.forEach((list, key) => {
    const rowMap: Partial<Record<Language, CollabArtistRow>> = {};
    for (const r of list) rowMap[r.language] = r;
    // 공통 값의 기준 row: ko 우선.
    const base = rowMap.ko ?? list[0];
    const text = {} as Record<Language, Draft>;
    const values = {} as Record<Language, number>;
    for (const l of LANGS) {
      // 없는 언어 row 는 기준 row 텍스트로 채워 두고, 저장 때 INSERT.
      const src = rowMap[l] ?? base;
      text[l] = {
        category: src.category,
        title: src.title,
        description: src.description,
      };
      values[l] = (rowMap[l] ?? base).discount_value;
    }
    artists.push({
      key,
      rows: rowMap,
      text,
      discount_type: base.discount_type,
      values,
      link_url: base.link_url ?? "",
      is_published: base.is_published,
      order_num: base.order_num,
    });
  });
  return artists.sort((a, b) => a.order_num - b.order_num);
}

// dirty 비교용 직렬화 (즉시 저장 필드인 공개 / 순서는 제외).
function snapshotOf(a: Artist): string {
  return JSON.stringify([a.text, a.discount_type, a.values, a.link_url]);
}

export default function CollabManager({
  initialRows,
  locale,
  aiTranslationEnabled,
  pricing,
}: {
  initialRows: CollabArtistRow[];
  locale: Language;
  aiTranslationEnabled: boolean;
  pricing: Record<Language, Live2DPricing>;
}) {
  const router = useRouter();
  const { saveState, notifier } = useSaveIndicator();

  const initialArtists = useMemo(() => buildArtists(initialRows), [initialRows]);
  const [artists, setArtists] = useState<Artist[]>(initialArtists);
  const [baseline, setBaseline] = useState<Map<string, string>>(
    () => new Map(initialArtists.map((a) => [a.key, snapshotOf(a)])),
  );
  const [busy, setBusy] = useState(false);
  // 삭제 확인 중인 작가 (배너 관리와 같은 확인 모달).
  const [pendingDelete, setPendingDelete] = useState<Artist | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  // 서버가 refresh 로 새 props 를 주면 다시 동기화.
  useEffect(() => {
    setArtists(initialArtists);
    setBaseline(new Map(initialArtists.map((a) => [a.key, snapshotOf(a)])));
  }, [initialArtists]);

  const dirtyKeys = useMemo(
    () =>
      artists
        .filter((a) => baseline.get(a.key) !== snapshotOf(a))
        .map((a) => a.key),
    [artists, baseline],
  );

  useDirtyGuard(dirtyKeys.length, handleSaveAll);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function patchArtist(key: string, fn: (a: Artist) => Artist) {
    setArtists((prev) => prev.map((a) => (a.key === key ? fn(a) : a)));
  }

  function rowPayload(a: Artist, lang: Language) {
    return {
      category: a.text[lang].category.trim(),
      title: a.text[lang].title.trim(),
      description: a.text[lang].description.trim(),
      discount_type: a.discount_type,
      discount_value:
        a.discount_type === "percent" ? a.values.ko : a.values[lang],
      link_url: a.link_url.trim() || null,
      is_published: a.is_published,
      order_num: a.order_num,
    };
  }

  function validate(list: Artist[]): string | null {
    for (const a of list) {
      if (!a.text[locale].title.trim()) return "작가 이름이 비어 있습니다.";
      if (a.discount_type === "percent") {
        const v = a.values.ko;
        if (!Number.isFinite(v) || v < 0 || v > 100)
          return "할인율은 0부터 100 사이여야 합니다.";
      } else if (LANGS.some((l) => !Number.isFinite(a.values[l]) || a.values[l] < 0)) {
        return "할인 금액은 0 이상이어야 합니다.";
      }
    }
    return null;
  }

  // 작가 1명의 3개 언어 row 저장 (있으면 UPDATE, 없으면 INSERT).
  async function persistArtist(a: Artist): Promise<void> {
    const supabase = createClient();
    for (const lang of LANGS) {
      const payload = rowPayload(a, lang);
      const row = a.rows[lang];
      if (row) {
        const { error } = await supabase
          .from("collab_artists")
          .update(payload)
          .eq("id", row.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.from("collab_artists").insert({
          ...payload,
          translation_key: a.key,
          language: lang,
        });
        if (error) throw new Error(error.message);
      }
    }
  }

  async function handleSaveAll() {
    if (dirtyKeys.length === 0 || busy) return;
    const targets = artists.filter((a) => dirtyKeys.includes(a.key));
    const invalid = validate(targets);
    if (invalid) {
      alert(invalid);
      throw new Error(invalid);
    }
    setBusy(true);
    notifier.notifySaving();
    try {
      for (const a of targets) await persistArtist(a);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "unknown error";
      console.error("[admin/collab] save failed:", msg);
      notifier.notifyError();
      setBusy(false);
      alert(`저장 중 오류가 발생했습니다.\n(${msg})`);
      throw e;
    }
    notifier.notifySaved();
    setBaseline((prev) => {
      const next = new Map(prev);
      for (const a of targets) next.set(a.key, snapshotOf(a));
      return next;
    });

    // KO 탭 + AI 토글 ON: KO 텍스트가 바뀐 작가만 EN/JP 번역 제안.
    if (locale === "ko" && aiTranslationEnabled) {
      const changed = targets.filter((a) => {
        const before = baseline.get(a.key);
        if (!before) return true;
        const prevText = (JSON.parse(before) as [Record<Language, Draft>])[0];
        return JSON.stringify(prevText.ko) !== JSON.stringify(a.text.ko);
      });
      if (changed.length > 0) await offerTranslation(changed, baseline);
    }
    setBusy(false);
    router.refresh();
  }

  // before: 저장 전 기준값. EN/JP 에서 직접 고친 칸(미리보기에서 그 언어로 수정 등) 은 번역으로 덮지 않는다.
  async function offerTranslation(list: Artist[], before: Map<string, string>) {
    const proceed = window.confirm(
      `변경된 작가 ${list.length}명의 영어/일본어 번역본도 만드시겠습니까?\n\n` +
        `기존 번역본을 덮어씁니다. AI 번역 비용이 발생합니다.\n\n` +
        `[확인] 예, 번역합니다\n[취소] 아니오, 한국어만`,
    );
    if (!proceed) return;

    notifier.notifySaving();
    const supabase = createClient();
    let success = 0;
    let fail = 0;
    for (const a of list) {
      try {
        const ko = a.text.ko;
        const fields = ["category", "title", "description"] as const;
        const prevRaw = before.get(a.key);
        const prevText = prevRaw
          ? (JSON.parse(prevRaw) as [Record<Language, Draft>])[0]
          : null;
        const handEdited = (lang: "en" | "jp", f: keyof Draft) =>
          prevText !== null && prevText[lang][f] !== a.text[lang][f];
        const out: Record<"en" | "jp", Partial<Draft>> = { en: {}, jp: {} };
        for (const f of fields) {
          if (!ko[f].trim()) continue;
          if (handEdited("en", f) && handEdited("jp", f)) continue;
          const r = await translateText(ko[f], ["en", "jp"], `협업 작가 ${f === "title" ? "이름" : f === "category" ? "분류" : "소개"}`);
          if (!handEdited("en", f)) out.en[f] = r.translations.en;
          if (!handEdited("jp", f)) out.jp[f] = r.translations.jp;
        }
        for (const lang of ["en", "jp"] as const) {
          if (Object.keys(out[lang]).length === 0) continue;
          const { error } = await supabase
            .from("collab_artists")
            .update(out[lang])
            .eq("translation_key", a.key)
            .eq("language", lang);
          if (error) throw new Error(error.message);
        }
        success++;
      } catch (e) {
        fail++;
        console.error("[admin/collab] translation failed:", e);
      }
    }
    if (fail > 0) {
      notifier.notifyError();
      alert(`${success}명 번역 성공, ${fail}명 실패.`);
    } else {
      notifier.notifySaved();
      alert(`${success}명 번역 완료.`);
    }
  }

  async function addArtist() {
    if (busy) return;
    setBusy(true);
    notifier.notifySaving();
    const supabase = createClient();
    const key = crypto.randomUUID();
    const order =
      artists.length === 0 ? 0 : Math.max(...artists.map((a) => a.order_num)) + 1;
    // 새 작가는 비공개로 시작 (내용을 채운 뒤 공개). 3개 언어 row 를 함께 만든다.
    const { data, error } = await supabase
      .from("collab_artists")
      .insert(
        LANGS.map((lang) => ({
          translation_key: key,
          language: lang,
          category: "",
          title: "",
          description: "",
          discount_type: "percent" as const,
          discount_value: 0,
          link_url: null,
          order_num: order,
          is_published: false,
        })),
      )
      .select();
    setBusy(false);
    if (error || !data) {
      console.error("[admin/collab] add failed:", error?.message);
      notifier.notifyError();
      alert("작가 추가에 실패했습니다.");
      return;
    }
    const [artist] = buildArtists(data);
    setArtists((prev) => [...prev, artist]);
    setBaseline((prev) => new Map(prev).set(artist.key, snapshotOf(artist)));
    notifier.notifySaved();
  }

  function artistName(a: Artist): string {
    return a.text[locale].title || a.text.ko.title || "이름 없는 작가";
  }

  async function confirmDeleteArtist() {
    const a = pendingDelete;
    if (!a || deleting) return;
    setDeleting(true);
    notifier.notifySaving();
    const supabase = createClient();
    const { error } = await supabase
      .from("collab_artists")
      .delete()
      .eq("translation_key", a.key);
    setDeleting(false);
    if (error) {
      console.error("[admin/collab] delete failed:", error.message);
      notifier.notifyError();
      alert("삭제에 실패했습니다.");
      return;
    }
    setPendingDelete(null);
    setArtists((prev) => prev.filter((x) => x.key !== a.key));
    notifier.notifySaved();
    router.refresh();
  }

  async function togglePublished(a: Artist, next: boolean) {
    if (next && !a.text.ko.title.trim()) {
      alert("공개하려면 KO 탭에서 작가 이름을 먼저 입력하고 저장해야 합니다.");
      return;
    }
    patchArtist(a.key, (x) => ({ ...x, is_published: next }));
    notifier.notifySaving();
    const supabase = createClient();
    const { error } = await supabase
      .from("collab_artists")
      .update({ is_published: next })
      .eq("translation_key", a.key);
    if (error) {
      console.error("[admin/collab] publish toggle failed:", error.message);
      patchArtist(a.key, (x) => ({ ...x, is_published: !next }));
      notifier.notifyError();
      return;
    }
    notifier.notifySaved();
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = artists.findIndex((a) => a.key === active.id);
    const newIndex = artists.findIndex((a) => a.key === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const reordered = arrayMove(artists, oldIndex, newIndex).map((a, i) => ({
      ...a,
      order_num: i,
    }));
    setArtists(reordered);
    notifier.notifySaving();
    const supabase = createClient();
    const results = await Promise.all(
      reordered.map((a) =>
        supabase
          .from("collab_artists")
          .update({ order_num: a.order_num })
          .eq("translation_key", a.key),
      ),
    );
    if (results.some((r) => r.error)) notifier.notifyError();
    else notifier.notifySaved();
  }

  // ── 미리보기 ──
  // 공개 페이지와 같게: 공개 작가만 순서대로, 한 언어로 풀어서 (id 는 translation_key).
  function previewArtists(lang: Language): CollabArtist[] {
    return artists
      .filter((a) => a.is_published)
      .sort((x, y) => x.order_num - y.order_num)
      .map((a) => ({
        id: a.key,
        category: a.text[lang].category,
        title: a.text[lang].title,
        description: a.text[lang].description,
        discount_type: a.discount_type,
        discount_value: a.discount_type === "percent" ? a.values.ko : a.values[lang],
        link_url: a.link_url,
        sort_order: a.order_num,
        language: lang,
      }));
  }

  function previewText(key: string, lang: Language, field: CollabTextField, value: string) {
    patchArtist(key, (a) => ({
      ...a,
      text: { ...a.text, [lang]: { ...a.text[lang], [field]: value } },
    }));
  }

  // percent 는 세 언어 공통 값(기존 저장 규칙), fixed 는 그 언어 금액.
  function previewValue(key: string, lang: Language, value: number) {
    patchArtist(key, (a) => ({
      ...a,
      values:
        a.discount_type === "percent"
          ? { ko: value, en: value, jp: value }
          : { ...a.values, [lang]: value },
    }));
  }

  // 할인 방식 전환. 저장된 방식으로 되돌리면 저장된 값을 다시 쓰고, 다른 방식이면 편집 화면처럼 0 부터.
  function previewType(key: string, type: CollabDiscountType) {
    patchArtist(key, (a) => {
      if (a.discount_type === type) return a;
      const savedType = (a.rows.ko ?? Object.values(a.rows)[0])?.discount_type;
      const values =
        savedType === type
          ? {
              ko: a.rows.ko?.discount_value ?? 0,
              en: (a.rows.en ?? a.rows.ko)?.discount_value ?? 0,
              jp: (a.rows.jp ?? a.rows.ko)?.discount_value ?? 0,
            }
          : { ko: 0, en: 0, jp: 0 };
      return { ...a, discount_type: type, values };
    });
  }

  // percent 에서 금액 할인으로 바꿨는데 다른 언어 금액이 비어 있으면 안내 띠에 경고 (저장은 막지 않는다).
  function previewWarnings(lang: Language): string[] {
    const out: string[] = [];
    for (const a of artists) {
      if (!a.is_published || a.discount_type !== "fixed") continue;
      const savedType = (a.rows.ko ?? Object.values(a.rows)[0])?.discount_type;
      if (savedType !== "percent") continue;
      const empty = LANGS.filter((l) => l !== lang && !(a.values[l] > 0));
      if (empty.length === 0) continue;
      const name = a.text[lang].title || a.text.ko.title || "이름 없는 작가";
      out.push(
        `${name}: 다른 언어의 할인 금액이 비어 있습니다 (${empty.map((l) => LANG_LABEL[l]).join(", ")}).`,
      );
    }
    return out;
  }

  const saveError = validate(artists.filter((a) => dirtyKeys.includes(a.key)));
  const hiddenCount = artists.filter((a) => !a.is_published).length;

  const status = busy
    ? "저장 중..."
    : saveState === "error"
      ? "저장하지 못했습니다"
      : dirtyKeys.length > 0
        ? `● 저장되지 않은 변경사항 ${dirtyKeys.length}개`
        : saveState === "saving"
          ? "저장 중..."
          : "모든 변경사항이 저장되었습니다";

  return (
    <div className="admin-collab-page">
      <div className="admin-main-card admin-edit-head">
        <AdminPageHeader
          title="협업 작가 관리"
          sub="Live2D 페이지 협업 작가 코너와 할인. 이름, 분류, 소개는 언어 탭별로 입력합니다."
          locale={locale}
        />
        <p className="admin-collab-note">
          할인은 &quot;일러스트 + 리깅&quot; 가격에만 적용됩니다. 공개 토글과 순서는 바로 저장됩니다.
        </p>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={artists.map((a) => a.key)}
          strategy={verticalListSortingStrategy}
        >
          <div className="admin-collab-list">
            {artists.length === 0 && (
              <p className="admin-edit-card admin-pricing-empty">
                등록된 협업 작가가 없습니다. 아래 버튼으로 추가할 수 있습니다.
              </p>
            )}
            {artists.map((a) => (
              <ArtistCard
                key={a.key}
                artist={a}
                locale={locale}
                dirty={dirtyKeys.includes(a.key)}
                onPatch={(fn) => patchArtist(a.key, fn)}
                onTogglePublished={(next) => togglePublished(a, next)}
                onDelete={() => setPendingDelete(a)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <button
        type="button"
        className="admin-pricing-add-btn"
        onClick={addArtist}
        disabled={busy}
      >
        + 협업 작가 추가
      </button>

      {pendingDelete && (
        <ConfirmDeleteDialog
          title={`"${artistName(pendingDelete)}" 작가를 삭제하시겠습니까?`}
          message="KO/EN/JP 세 언어 내용이 모두 삭제되고 되돌릴 수 없습니다. Live2D 페이지의 협업 작가 코너에서도 사라집니다."
          busy={deleting}
          onCancel={() => setPendingDelete(null)}
          onConfirm={confirmDeleteArtist}
        />
      )}
      <AdminActionBar
        status={
          <span className={dirtyKeys.length > 0 && !busy ? "admin-action-bar-dirty" : undefined}>
            {status}
          </span>
        }
      >
        <button
          type="button"
          className="admin-action-btn"
          onClick={() => setPreviewOpen(true)}
        >
          미리보기
        </button>
        <button
          type="button"
          className="admin-action-btn admin-action-btn-primary"
          onClick={() => handleSaveAll().catch(() => {})}
          disabled={busy || dirtyKeys.length === 0}
        >
          {busy ? "저장 중..." : "저장"}
        </button>
      </AdminActionBar>

      {previewOpen && (
        <CollabPreview
          editorLocale={locale}
          getArtists={previewArtists}
          hiddenCount={hiddenCount}
          pricing={pricing}
          warnings={previewWarnings}
          onText={previewText}
          onValue={previewValue}
          onType={previewType}
          dirty={dirtyKeys.length > 0}
          busy={busy}
          errors={dirtyKeys.length > 0 && saveError ? [saveError] : []}
          canSave={dirtyKeys.length > 0 && !busy && !saveError}
          onSave={() => handleSaveAll().catch(() => {})}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </div>
  );
}

function ArtistCard({
  artist,
  locale,
  dirty,
  onPatch,
  onTogglePublished,
  onDelete,
}: {
  artist: Artist;
  locale: Language;
  dirty: boolean;
  onPatch: (fn: (a: Artist) => Artist) => void;
  onTogglePublished: (next: boolean) => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: artist.key });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.7 : 1,
  };
  const t = artist.text[locale];
  const idp = `collab-${artist.key}`;

  function setText(field: keyof Draft, value: string) {
    onPatch((a) => ({
      ...a,
      text: { ...a.text, [locale]: { ...a.text[locale], [field]: value } },
    }));
  }

  function setValue(lang: Language | "all", raw: string) {
    const v = raw === "" ? 0 : Number(raw);
    onPatch((a) => ({
      ...a,
      values:
        lang === "all"
          ? { ko: v, en: v, jp: v }
          : { ...a.values, [lang]: v },
    }));
  }

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`admin-edit-card admin-collab-card${dirty ? " is-dirty" : ""}${artist.is_published ? "" : " is-hidden"}`}
    >
      <div className="admin-collab-card-head">
        <button
          type="button"
          className="admin-pricing-handle"
          aria-label="순서 드래그"
          {...attributes}
          {...listeners}
        >
          ⋮⋮
        </button>
        <strong className="admin-collab-card-title">
          {t.title || "이름 없는 작가"}
        </strong>
        <div className="admin-item-actions">
          <PublishToggle
            checked={artist.is_published}
            onChange={onTogglePublished}
            name={t.title || "이름 없는 작가"}
          />
          <DeleteIconButton
            label={`${t.title || "이름 없는 작가"} 삭제`}
            onClick={onDelete}
          />
        </div>
      </div>

      <div className="admin-collab-grid">
        <label className="admin-collab-field" htmlFor={`${idp}-category`}>
          <span className="admin-settings-label">분류</span>
          <input
            id={`${idp}-category`}
            type="text"
            className="admin-form-input"
            value={t.category}
            placeholder="예: 디자인 협업"
            onChange={(e) => setText("category", e.target.value)}
          />
        </label>
        <label className="admin-collab-field" htmlFor={`${idp}-title`}>
          <span className="admin-settings-label">작가 이름</span>
          <input
            id={`${idp}-title`}
            type="text"
            className="admin-form-input"
            value={t.title}
            placeholder="예: LB 작가님"
            onChange={(e) => setText("title", e.target.value)}
          />
        </label>
        <label
          className="admin-collab-field admin-collab-field-wide"
          htmlFor={`${idp}-desc`}
        >
          <span className="admin-settings-label">소개</span>
          <textarea
            id={`${idp}-desc`}
            className="admin-form-input admin-settings-textarea"
            rows={2}
            value={t.description}
            onChange={(e) => setText("description", e.target.value)}
          />
        </label>
        <label
          className="admin-collab-field admin-collab-field-wide"
          htmlFor={`${idp}-link`}
        >
          <span className="admin-settings-label">작가님 링크 (모든 언어 공통)</span>
          <input
            id={`${idp}-link`}
            type="url"
            className="admin-form-input"
            value={artist.link_url}
            placeholder="https://"
            onChange={(e) =>
              onPatch((a) => ({ ...a, link_url: e.target.value }))
            }
          />
        </label>

        <fieldset className="admin-collab-field admin-collab-field-wide admin-collab-discount">
          <legend className="admin-settings-label">할인 (모든 언어 공통)</legend>
          <div className="admin-collab-discount-row">
            <AdminSelect
              wrapperClassName="admin-collab-type"
              value={artist.discount_type}
              aria-label="할인 방식"
              onChange={(e) =>
                onPatch((a) => {
                  const nextType = e.target.value as CollabDiscountType;
                  // 방식이 바뀌면 값은 0 부터 다시 입력.
                  return {
                    ...a,
                    discount_type: nextType,
                    values: { ko: 0, en: 0, jp: 0 },
                  };
                })
              }
            >
              <option value="percent">% 할인</option>
              <option value="fixed">금액 할인</option>
            </AdminSelect>

            {artist.discount_type === "percent" ? (
              <label className="admin-collab-amount">
                <input
                  type="number"
                  className="admin-form-input"
                  min={0}
                  max={100}
                  step={1}
                  value={artist.values.ko}
                  aria-label="할인율 (%)"
                  onChange={(e) => setValue("all", e.target.value)}
                />
                <span>%</span>
              </label>
            ) : (
              <div className="admin-collab-amounts">
                {LANGS.map((lang) => (
                  <div key={lang} className="admin-collab-amount">
                    <span className="admin-collab-amount-lang">
                      {LANG_LABEL[lang]}
                    </span>
                    <PriceInput
                      id={`${idp}-amount-${lang}`}
                      symbol={CURRENCY[lang]}
                      value={artist.values[lang]}
                      label={`${LANG_LABEL[lang]} 할인 금액`}
                      onChange={(v) => setValue(lang, v === null ? "" : String(v))}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
          {artist.discount_type === "fixed" && (
            <p className="admin-settings-hint">
              페이지 언어에 맞는 통화의 금액만큼 할인됩니다 (KO 원, EN 달러, JP 엔).
            </p>
          )}
        </fieldset>
      </div>
    </article>
  );
}
