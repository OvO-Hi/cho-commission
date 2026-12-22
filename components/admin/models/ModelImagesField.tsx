"use client";

import { useRef, useState, type DragEvent, type ReactNode } from "react";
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
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ImagePlus } from "lucide-react";

import DeleteIconButton from "@/components/admin/DeleteIconButton";

// 모델 이미지 (썸네일 1장 + 상세 이미지 여러 장).
// 고른 파일은 바로 올리지 않고 브라우저 안의 blob: 주소로 미리 보여준다. 실제 업로드는 저장할 때
// (ModelEditor.save). 그래서 미리보기나 저장 취소로 버킷에 파일이 남지 않는다.

export type ImageItem = {
  id: string;
  // 저장돼 있던 이미지: 스토리지 공개 URL. 새로 고른 이미지: blob: 미리보기 URL.
  url: string;
  // 새로 고른 이미지만. 저장할 때 업로드한다.
  file?: File;
};

export function imageFromUrl(url: string): ImageItem {
  return { id: crypto.randomUUID(), url };
}

function imageFromFile(file: File): ImageItem {
  return { id: crypto.randomUUID(), url: URL.createObjectURL(file), file };
}

// 이미지 파일만 골라 ImageItem 으로. 아닌 파일이 섞여 있으면 onReject 로 알린다.
function toItems(files: FileList | File[], onReject: () => void): ImageItem[] {
  const list = Array.from(files);
  const images = list.filter((f) => f.type.startsWith("image/"));
  if (images.length < list.length) onReject();
  return images.map(imageFromFile);
}

function hasFiles(e: DragEvent) {
  return Array.from(e.dataTransfer.types).includes("Files");
}

// 파일을 끌어다 놓을 수 있는 영역. 끌고 들어오면 테두리 강조.
function DropZone({
  onFiles,
  className,
  children,
  label,
}: {
  onFiles: (files: FileList) => void;
  className: string;
  children: ReactNode;
  label: string;
}) {
  const [over, setOver] = useState(false);
  const depth = useRef(0);
  return (
    <div
      className={`${className}${over ? " is-dragover" : ""}`}
      aria-label={label}
      onDragEnter={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        depth.current += 1;
        setOver(true);
      }}
      onDragOver={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={(e) => {
        if (!hasFiles(e)) return;
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) setOver(false);
      }}
      onDrop={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        depth.current = 0;
        setOver(false);
        if (e.dataTransfer.files.length > 0) onFiles(e.dataTransfer.files);
      }}
    >
      {children}
    </div>
  );
}

export default function ModelImagesField({
  thumbnail,
  images,
  disabled,
  onThumbnailChange,
  onImagesChange,
}: {
  thumbnail: ImageItem | null;
  images: ImageItem[];
  disabled: boolean;
  onThumbnailChange: (next: ImageItem | null) => void;
  onImagesChange: (next: ImageItem[]) => void;
}) {
  const thumbInputRef = useRef<HTMLInputElement>(null);
  const imagesInputRef = useRef<HTMLInputElement>(null);
  const reject = () => alert("이미지 파일만 올릴 수 있습니다.");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function setThumbFiles(files: FileList | File[]) {
    const [item] = toItems(files, reject);
    if (item) onThumbnailChange(item);
  }

  function addImageFiles(files: FileList | File[]) {
    const items = toItems(files, reject);
    if (items.length > 0) onImagesChange([...images, ...items]);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = images.findIndex((i) => i.id === active.id);
    const to = images.findIndex((i) => i.id === over.id);
    if (from < 0 || to < 0) return;
    onImagesChange(arrayMove(images, from, to));
  }

  return (
    <div className="admin-model-images-field">
      <div className="admin-settings-field">
        <span className="admin-settings-label">썸네일</span>
        <p className="admin-settings-hint">
          목록 카드에 정사각형으로 표시됩니다. 없으면 첫 번째 상세 이미지를 사용합니다.
        </p>
        <input
          ref={thumbInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            if (e.target.files) setThumbFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <DropZone
          className="admin-image-tiles admin-image-tiles-single"
          label="썸네일 (파일을 끌어다 놓을 수 있습니다)"
          onFiles={setThumbFiles}
        >
          {thumbnail ? (
            <div className="admin-image-tile">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumbnail.url} alt="썸네일" />
              {thumbnail.file && <span className="admin-image-tile-new">새 이미지</span>}
              <div className="admin-image-tile-actions">
                <button
                  type="button"
                  className="admin-image-tile-btn"
                  onClick={() => thumbInputRef.current?.click()}
                  disabled={disabled}
                >
                  교체
                </button>
                <DeleteIconButton
                  label="썸네일 빼기"
                  onClick={() => onThumbnailChange(null)}
                  disabled={disabled}
                />
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="admin-image-add"
              onClick={() => thumbInputRef.current?.click()}
              disabled={disabled}
            >
              <ImagePlus size={22} strokeWidth={1.6} aria-hidden />
              <span>썸네일 선택</span>
              <span className="admin-image-add-sub">또는 끌어다 놓기</span>
            </button>
          )}
        </DropZone>
      </div>

      <div className="admin-settings-field">
        <span className="admin-settings-label">상세 이미지</span>
        <p className="admin-settings-hint">
          상세 페이지에 이 순서대로 원본 비율로 표시됩니다. 끌어서 순서를 바꿀 수 있습니다.
        </p>
        <input
          ref={imagesInputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files) addImageFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <DropZone
          className="admin-image-tiles"
          label="상세 이미지 (파일을 끌어다 놓을 수 있습니다)"
          onFiles={addImageFiles}
        >
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={images.map((i) => i.id)} strategy={rectSortingStrategy}>
              {images.map((item, index) => (
                <SortableTile
                  key={item.id}
                  item={item}
                  index={index}
                  disabled={disabled}
                  onRemove={() => onImagesChange(images.filter((i) => i.id !== item.id))}
                />
              ))}
            </SortableContext>
          </DndContext>
          <button
            type="button"
            className="admin-image-add"
            onClick={() => imagesInputRef.current?.click()}
            disabled={disabled}
          >
            <ImagePlus size={22} strokeWidth={1.6} aria-hidden />
            <span>이미지 추가</span>
            <span className="admin-image-add-sub">또는 끌어다 놓기</span>
          </button>
        </DropZone>
      </div>
    </div>
  );
}

function SortableTile({
  item,
  index,
  disabled,
  onRemove,
}: {
  item: ImageItem;
  index: number;
  disabled: boolean;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id, disabled });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 2 : undefined,
    opacity: isDragging ? 0.8 : 1,
  };
  return (
    <div ref={setNodeRef} style={style} className="admin-image-tile">
      <button
        type="button"
        className="admin-image-tile-drag"
        aria-label={`${index + 1}번 이미지 순서 드래그`}
        {...attributes}
        {...listeners}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.url} alt="" draggable={false} />
      </button>
      <span className="admin-image-tile-index" aria-hidden>
        {index + 1}
      </span>
      {item.file && <span className="admin-image-tile-new">새 이미지</span>}
      <div className="admin-image-tile-actions">
        <DeleteIconButton label={`${index + 1}번 이미지 빼기`} onClick={onRemove} disabled={disabled} />
      </div>
    </div>
  );
}
