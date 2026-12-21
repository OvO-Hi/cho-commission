"use client";

import { useState } from "react";
import { X } from "lucide-react";

import type { LineItem } from "../LineListEditor";
import InlineText from "./InlineText";

// 미리보기 안의 포함 파일, 포함 요소 목록. 항목마다 그 자리에서 고치고, 추가와 삭제도 여기서 한다.
//   - 항목 Enter: 확정하고 바로 아래 새 항목 편집 (편집 화면의 항목 목록 편집기와 같은 동작)
//   - 빈 항목에서 Backspace: 그 항목을 지우고 위 항목 편집
//   - 비운 채 확정하거나, 새 항목을 Esc 로 취소하면 그 항목은 빠진다
//   - 마우스를 올리면 항목 오른쪽에 삭제 버튼, 목록 끝에 "+ 항목 추가"
// 빈 항목은 저장할 때 빠지므로 (itemsToLines) 미리보기에서도 지금 편집 중인 항목만 빼고 숨긴다.

export default function InlineList({
  items,
  onChange,
  label,
}: {
  items: LineItem[];
  onChange: (next: LineItem[]) => void;
  /** 목록 이름 (예: 포함 파일) */
  label: string;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const visible = items.filter((i) => i.value.trim() !== "" || i.id === editingId);

  function commit(id: string, value: string) {
    const v = value.trim();
    onChange(
      v === ""
        ? items.filter((i) => i.id !== id)
        : items.map((i) => (i.id === id ? { ...i, value: v } : i)),
    );
  }

  function enter(id: string, value: string) {
    const v = value.trim();
    if (v === "") {
      // 빈 항목에서 Enter 는 새 항목을 더 만들지 않고 끝낸다.
      onChange(items.filter((i) => i.id !== id));
      setEditingId(null);
      return;
    }
    const created: LineItem = { id: crypto.randomUUID(), value: "" };
    const next = items.map((i) => (i.id === id ? { ...i, value: v } : i));
    next.splice(next.findIndex((i) => i.id === id) + 1, 0, created);
    onChange(next);
    setEditingId(created.id);
  }

  function backspaceEmpty(id: string) {
    const index = visible.findIndex((i) => i.id === id);
    const prev = index > 0 ? visible[index - 1] : null;
    onChange(items.filter((i) => i.id !== id));
    setEditingId(prev ? prev.id : null);
  }

  function cancel(id: string) {
    // 방금 만든 빈 항목은 취소하면 없앤다.
    if (items.find((i) => i.id === id)?.value.trim() === "") {
      onChange(items.filter((i) => i.id !== id));
    }
  }

  function add() {
    const created: LineItem = { id: crypto.randomUUID(), value: "" };
    onChange([...items, created]);
    setEditingId(created.id);
  }

  return (
    <>
      {visible.length > 0 && (
        <ul className="model-info-list mpe-list">
          {visible.map((item, index) => (
            <li key={item.id} className="mpe-list-item">
              <InlineText
                block
                value={item.value}
                placeholder="항목 입력"
                label={`${label} ${index + 1}번 항목`}
                editing={editingId === item.id}
                onEditingChange={(on) =>
                  setEditingId((cur) => (on ? item.id : cur === item.id ? null : cur))
                }
                onCommit={(v) => commit(item.id, v)}
                onEnter={(v) => enter(item.id, v)}
                onBackspaceEmpty={() => backspaceEmpty(item.id)}
                onCancel={() => cancel(item.id)}
              />
              {editingId !== item.id && (
                <button
                  type="button"
                  className="mpe-item-delete"
                  aria-label={`${label} ${index + 1}번 항목 삭제`}
                  title="항목 삭제"
                  onClick={() => onChange(items.filter((i) => i.id !== item.id))}
                >
                  <X size={13} strokeWidth={2.5} aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {visible.length === 0 && <p className="mpe-list-empty">등록된 항목이 없습니다.</p>}
      <button type="button" className="mpe-add" onClick={add}>
        + 항목 추가
      </button>
    </>
  );
}
