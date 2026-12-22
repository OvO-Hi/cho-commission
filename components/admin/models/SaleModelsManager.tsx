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
import ConfirmDeleteDialog from "@/components/admin/ConfirmDeleteDialog";
import DeleteIconButton from "@/components/admin/DeleteIconButton";
import PublishToggle from "@/components/admin/PublishToggle";
import { useSaveIndicator } from "@/lib/admin/useSaveIndicator";
import { formatPrice } from "@/lib/i18n/formatPrice";
import { deleteImage, extractStoragePath } from "@/lib/storage/upload";
import { createClient } from "@/lib/supabase/client";
import type { Language, SaleModelRow, SaleModelStatus } from "@/types/database";

import ModelEditor from "./ModelEditor";
import type { ModelPreviewContext } from "./ModelPreview";
import { groupModels, type ModelGroup } from "./model-groups";

// 모델 판매 관리 > 모델: 목록(썸네일, 이름, 가격, 상태, 공개) + 등록/수정 편집 화면.
// 목록에서 바로 바꾸는 판매 상태, 공개 여부, 순서는 즉시 저장. 상세 내용은 편집 화면에서 저장.

export default function SaleModelsManager({
  initialRows,
  locale,
  aiTranslationEnabled,
  previewContexts,
}: {
  initialRows: SaleModelRow[];
  locale: Language;
  aiTranslationEnabled: boolean;
  previewContexts: Record<Language, ModelPreviewContext>;
}) {
  const router = useRouter();
  const { saveState, notifier } = useSaveIndicator();
  const initialGroups = useMemo(() => groupModels(initialRows), [initialRows]);
  const [models, setModels] = useState<ModelGroup[]>(initialGroups);
  // null: 목록, "new": 새 모델, 그 외: 편집 중인 translation_key
  const [editing, setEditing] = useState<string | null>(null);
  // 삭제 확인 중인 모델 (배너 관리와 같은 확인 모달).
  const [pendingDelete, setPendingDelete] = useState<ModelGroup | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => setModels(initialGroups), [initialGroups]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function patch(key: string, p: Partial<ModelGroup>) {
    setModels((prev) => prev.map((m) => (m.key === key ? { ...m, ...p } : m)));
  }

  async function updateShared(
    m: ModelGroup,
    p: { status?: SaleModelStatus; is_published?: boolean },
    rollback: Partial<ModelGroup>,
  ) {
    patch(m.key, p);
    notifier.notifySaving();
    const supabase = createClient();
    const { error } = await supabase
      .from("sale_models")
      .update(p)
      .eq("translation_key", m.key);
    if (error) {
      console.error("[admin/sale-models] quick update failed:", error.message);
      patch(m.key, rollback);
      notifier.notifyError();
      return;
    }
    notifier.notifySaved();
  }

  function modelName(m: ModelGroup): string {
    return m.text[locale].name || m.text.ko.name || "이름 없는 모델";
  }

  async function confirmDeleteModel() {
    const m = pendingDelete;
    if (!m || deleting) return;
    setDeleting(true);
    notifier.notifySaving();
    const supabase = createClient();
    const { error } = await supabase
      .from("sale_models")
      .delete()
      .eq("translation_key", m.key);
    if (error) {
      console.error("[admin/sale-models] delete failed:", error.message);
      setDeleting(false);
      notifier.notifyError();
      alert("삭제에 실패했습니다.");
      return;
    }
    // DB 삭제가 성공한 뒤에만 스토리지 파일 정리 (실패하면 파일이 남아 있어 복구 가능).
    const urls = [m.thumbnail_url, ...m.image_urls].filter(
      (u): u is string => !!u,
    );
    await Promise.all(
      urls.map((u) => {
        const path = extractStoragePath(u, "sale-models");
        return path ? deleteImage("sale-models", path) : Promise.resolve(true);
      }),
    );
    setDeleting(false);
    setPendingDelete(null);
    setModels((prev) => prev.filter((x) => x.key !== m.key));
    notifier.notifySaved();
    router.refresh();
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = models.findIndex((m) => m.key === active.id);
    const newIndex = models.findIndex((m) => m.key === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const reordered = arrayMove(models, oldIndex, newIndex).map((m, i) => ({
      ...m,
      order_num: i,
    }));
    setModels(reordered);
    notifier.notifySaving();
    const supabase = createClient();
    const results = await Promise.all(
      reordered.map((m) =>
        supabase
          .from("sale_models")
          .update({ order_num: m.order_num })
          .eq("translation_key", m.key),
      ),
    );
    if (results.some((r) => r.error)) notifier.notifyError();
    else notifier.notifySaved();
  }

  if (editing !== null) {
    const target = editing === "new" ? null : models.find((m) => m.key === editing) ?? null;
    return (
      <ModelEditor
        model={target}
        locale={locale}
        aiTranslationEnabled={aiTranslationEnabled}
        previewContexts={previewContexts}
        nextOrder={
          models.length === 0 ? 0 : Math.max(...models.map((m) => m.order_num)) + 1
        }
        onClose={(saved) => {
          setEditing(null);
          if (saved) router.refresh();
        }}
      />
    );
  }

  return (
    <div className="admin-main-card">
      <AdminPageHeader
        title="모델"
        sub="모델 판매 페이지에 올릴 모델을 관리합니다. 판매 상태와 공개 여부는 목록에서 바로 바꿀 수 있습니다."
        locale={locale}
        saveState={saveState}
      />

      <div className="admin-models-actions">
        <button
          type="button"
          className="admin-action-btn admin-action-btn-primary"
          onClick={() => setEditing("new")}
        >
          + 새 모델 등록
        </button>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={models.map((m) => m.key)}
          strategy={verticalListSortingStrategy}
        >
          <ul className="admin-models-list">
            {models.length === 0 && (
              <li className="admin-pricing-empty">
                등록된 모델이 없습니다. 위 버튼으로 첫 모델을 등록할 수 있습니다.
              </li>
            )}
            {models.map((m) => (
              <ModelRow
                key={m.key}
                model={m}
                locale={locale}
                onStatus={(status) =>
                  updateShared(m, { status }, { status: m.status })
                }
                onPublished={(is_published) =>
                  updateShared(m, { is_published }, { is_published: m.is_published })
                }
                onEdit={() => setEditing(m.key)}
                onDelete={() => setPendingDelete(m)}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>

      {pendingDelete && (
        <ConfirmDeleteDialog
          title={`"${modelName(pendingDelete)}" 모델을 삭제하시겠습니까?`}
          message="KO/EN/JP 세 언어 내용과 업로드한 이미지가 모두 삭제되고 되돌릴 수 없습니다. 판매 상태만 바꾸려면 판매완료나 비공개를 사용합니다."
          busy={deleting}
          onCancel={() => setPendingDelete(null)}
          onConfirm={confirmDeleteModel}
        />
      )}
    </div>
  );
}

function ModelRow({
  model,
  locale,
  onStatus,
  onPublished,
  onEdit,
  onDelete,
}: {
  model: ModelGroup;
  locale: Language;
  onStatus: (s: SaleModelStatus) => void;
  onPublished: (v: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: model.key });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.7 : 1,
  };
  const name = model.text[locale].name || model.text.ko.name || "이름 없는 모델";
  const thumb = model.thumbnail_url ?? model.image_urls[0] ?? null;

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`admin-models-row${model.is_published ? "" : " is-hidden"}`}
    >
      <button
        type="button"
        className="admin-pricing-handle"
        aria-label="순서 드래그"
        {...attributes}
        {...listeners}
      >
        ⋮⋮
      </button>
      <div className="admin-models-thumb">
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="" />
        ) : (
          <span aria-hidden="true">No image</span>
        )}
      </div>
      <div className="admin-models-info">
        <button type="button" className="admin-models-name" onClick={onEdit}>
          {name}
        </button>
        <span className="admin-models-price">
          {formatPrice(model.price[locale], locale)}
        </span>
      </div>
      <div className="admin-models-controls">
        <AdminSelect
          variant="compact"
          wrapperClassName="admin-models-status"
          value={model.status}
          aria-label={`${name} 판매 상태`}
          onChange={(e) => onStatus(e.target.value as SaleModelStatus)}
        >
          <option value="on_sale">판매중</option>
          <option value="sold_out">판매완료</option>
        </AdminSelect>
        <PublishToggle
          checked={model.is_published}
          onChange={onPublished}
          name={name}
        />
        <button type="button" className="admin-action-btn" onClick={onEdit}>
          수정
        </button>
        <DeleteIconButton label={`${name} 삭제`} onClick={onDelete} />
      </div>
    </li>
  );
}
