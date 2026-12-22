"use client";

import {
  useEffect,
  useRef,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";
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

import DeleteIconButton from "@/components/admin/DeleteIconButton";
import { splitLines } from "@/lib/utils/split-lines";

// 항목 목록 편집기 (포함 파일, 포함 요소).
// DB 에는 지금처럼 줄바꿈으로 이은 텍스트로 저장한다: 읽을 때 linesToItems, 저장할 때 itemsToLines.
//   - 항목마다 한 줄 입력칸, 왼쪽 드래그 손잡이(가격 관리와 같은 dnd-kit), 오른쪽 삭제
//   - Enter: 아래에 새 항목을 만들고 포커스 이동
//   - 빈 칸에서 Backspace: 그 항목을 지우고 위 칸으로 포커스
//   - 여러 줄 붙여넣기: 줄마다 항목으로 나눠 넣는다
//   - 빈 항목은 저장할 때 빠진다 (itemsToLines)

export type LineItem = { id: string; value: string };

function newId() {
  return crypto.randomUUID();
}

export function linesToItems(text: string): LineItem[] {
  return splitLines(text).map((value) => ({ id: newId(), value }));
}

export function itemsToLines(items: readonly LineItem[]): string {
  return items
    .map((i) => i.value.trim())
    .filter((v) => v.length > 0)
    .join("\n");
}

export default function LineListEditor({
  id,
  items,
  onChange,
  placeholder,
  addLabel = "+ 항목 추가",
}: {
  id: string;
  items: LineItem[];
  onChange: (next: LineItem[]) => void;
  placeholder?: string;
  addLabel?: string;
}) {
  const inputRefs = useRef(new Map<string, HTMLInputElement>());
  // 다음 렌더 후 포커스할 항목 (새로 만든 칸, 지운 칸의 위 칸)
  const focusNext = useRef<{ id: string; caret: "end" | "start" } | null>(null);

  useEffect(() => {
    const target = focusNext.current;
    if (!target) return;
    const el = inputRefs.current.get(target.id);
    if (el) {
      el.focus();
      const pos = target.caret === "end" ? el.value.length : 0;
      el.setSelectionRange(pos, pos);
    }
    focusNext.current = null;
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function update(itemId: string, value: string) {
    onChange(items.map((i) => (i.id === itemId ? { ...i, value } : i)));
  }

  function insertAfter(index: number, values: string[] = [""]) {
    const created = values.map((value) => ({ id: newId(), value }));
    const next = [...items];
    next.splice(index + 1, 0, ...created);
    focusNext.current = { id: created[created.length - 1].id, caret: "end" };
    onChange(next);
  }

  function remove(index: number, focusPrev: boolean) {
    const next = items.filter((_, i) => i !== index);
    if (focusPrev && index > 0) {
      focusNext.current = { id: items[index - 1].id, caret: "end" };
    } else if (next.length > 0) {
      focusNext.current = { id: next[Math.min(index, next.length - 1)].id, caret: "end" };
    }
    onChange(next);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>, index: number) {
    // 한글 조합 중 Enter 는 조합 확정용이라 무시.
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      insertAfter(index);
    } else if (e.key === "Backspace" && items[index].value === "" && items.length > 1) {
      e.preventDefault();
      remove(index, true);
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>, index: number) {
    const text = e.clipboardData.getData("text");
    if (!/\r?\n/.test(text)) return; // 한 줄이면 기본 붙여넣기
    e.preventDefault();
    const input = e.currentTarget;
    const current = items[index].value;
    const start = input.selectionStart ?? current.length;
    const end = input.selectionEnd ?? current.length;
    // 붙여넣은 첫 줄은 커서 자리에 이어 붙이고, 줄바꿈 뒤 줄들은 아래 새 항목으로. 빈 줄은 버린다.
    // (줄바꿈으로 시작하면 첫 조각이 비어 지금 칸 내용은 그대로 두고 다음 칸부터 들어간다.)
    const raw = text.split(/\r?\n/);
    const before = current.slice(0, start);
    const after = current.slice(end);
    let first = before + raw[0].trim();
    const rest = raw.slice(1).map((l) => l.trim()).filter((l) => l.length > 0);
    // 지금 칸이 비게 되면 다음 줄을 끌어와 채운다.
    if (first.trim() === "" && rest.length > 0) first = rest.shift() as string;
    if (rest.length === 0) {
      onChange(items.map((i, n) => (n === index ? { ...i, value: first + after } : i)));
      return;
    }
    const updated = items.map((i, n) => (n === index ? { ...i, value: first } : i));
    rest[rest.length - 1] = rest[rest.length - 1] + after;
    const created = rest.map((value) => ({ id: newId(), value }));
    updated.splice(index + 1, 0, ...created);
    focusNext.current = { id: created[created.length - 1].id, caret: "end" };
    onChange(updated);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = items.findIndex((i) => i.id === active.id);
    const to = items.findIndex((i) => i.id === over.id);
    if (from < 0 || to < 0) return;
    onChange(arrayMove(items, from, to));
  }

  function addAtEnd() {
    insertAfter(items.length - 1);
  }

  return (
    <div className="admin-lines" id={id}>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          <ol className="admin-lines-list">
            {items.map((item, index) => (
              <LineRow
                key={item.id}
                item={item}
                index={index}
                placeholder={placeholder}
                inputRef={(el) => {
                  if (el) inputRefs.current.set(item.id, el);
                  else inputRefs.current.delete(item.id);
                }}
                onChange={(v) => update(item.id, v)}
                onKeyDown={(e) => handleKeyDown(e, index)}
                onPaste={(e) => handlePaste(e, index)}
                onRemove={() => remove(index, false)}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      <button type="button" className="admin-pricing-add-btn" onClick={addAtEnd}>
        {addLabel}
      </button>
    </div>
  );
}

function LineRow({
  item,
  index,
  placeholder,
  inputRef,
  onChange,
  onKeyDown,
  onPaste,
  onRemove,
}: {
  item: LineItem;
  index: number;
  placeholder?: string;
  inputRef: (el: HTMLInputElement | null) => void;
  onChange: (v: string) => void;
  onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void;
  onPaste: (e: ClipboardEvent<HTMLInputElement>) => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.7 : 1,
  };
  return (
    <li ref={setNodeRef} style={style} className="admin-lines-row">
      <button
        type="button"
        className="admin-pricing-handle"
        aria-label={`${index + 1}번 항목 순서 드래그`}
        {...attributes}
        {...listeners}
      >
        ⋮⋮
      </button>
      <input
        ref={inputRef}
        type="text"
        className="admin-form-input"
        value={item.value}
        placeholder={index === 0 ? placeholder : undefined}
        aria-label={`${index + 1}번 항목`}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
      />
      <DeleteIconButton label={`${index + 1}번 항목 삭제`} onClick={onRemove} />
    </li>
  );
}
