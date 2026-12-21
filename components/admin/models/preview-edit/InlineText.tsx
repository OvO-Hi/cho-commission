"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Pencil } from "lucide-react";

// 미리보기 안의 글자 하나를 그 자리에서 고치는 칸.
//   - 평소: 원래 글자 그대로 + 마우스를 올리면 연한 테두리와 연필 (스타일은 preview-edit.css)
//   - 누르면 같은 글꼴의 입력칸으로 바뀐다. 바깥 클릭(blur) 이나 Enter 로 확정, Esc 로 취소.
//     여러 줄(소개) 은 Enter 가 줄바꿈이고 Cmd/Ctrl + Enter 로 확정.
//   - 입력칸은 비제어(defaultValue) 라 입력 중에는 부모 상태를 바꾸지 않고, 확정할 때 한 번만 onCommit.
//   - editing 을 넘기면 부모가 편집 상태를 정한다 (목록에서 Enter 로 다음 항목 편집 등).

type Kind = "line" | "multiline" | "number";

export default function InlineText({
  value,
  display,
  placeholder,
  label,
  kind = "line",
  block = false,
  editing: editingProp,
  onEditingChange,
  onCommit,
  onEnter,
  onBackspaceEmpty,
  onCancel,
}: {
  /** 확정된 값 (입력칸의 처음 값) */
  value: string;
  /** 평소 보여줄 모양. 없으면 value (가격의 통화 형식 등) */
  display?: ReactNode;
  /** 값이 비었을 때 흐리게 보여줄 글 */
  placeholder: string;
  /** 스크린 리더용 이름 (예: 모델 이름) */
  label: string;
  kind?: Kind;
  /** 한 줄 전체를 차지 (소개, 목록 항목) */
  block?: boolean;
  editing?: boolean;
  onEditingChange?: (editing: boolean) => void;
  onCommit: (value: string) => void;
  /** 한 줄 칸에서 Enter. 넘기면 확정 대신 이 함수가 불린다 (다음 항목 만들기) */
  onEnter?: (value: string) => void;
  /** 빈 칸에서 Backspace (항목 지우기) */
  onBackspaceEmpty?: () => void;
  onCancel?: () => void;
}) {
  const [selfEditing, setSelfEditing] = useState(false);
  const editing = editingProp ?? selfEditing;
  const fieldRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const viewRef = useRef<HTMLSpanElement>(null);
  // 확정이나 취소가 끝났는지. 입력칸이 사라질 때 오는 blur 를 한 번 더 확정하지 않게.
  const doneRef = useRef(false);
  // 키보드로 끝냈으면 원래 글자에 포커스를 돌려준다 (마우스로 바깥을 눌렀으면 그대로).
  const refocusView = useRef(false);

  function setEditing(next: boolean) {
    if (editingProp === undefined) setSelfEditing(next);
    onEditingChange?.(next);
  }

  useLayoutEffect(() => {
    if (!editing) return;
    doneRef.current = false;
    const el = fieldRef.current;
    if (!el) return;
    autosize(el);
    el.focus({ preventScroll: true });
    if (kind === "number") {
      el.select();
    } else {
      const end = el.value.length;
      el.setSelectionRange(end, end);
    }
  }, [editing, kind]);

  useEffect(() => {
    if (editing || !refocusView.current) return;
    refocusView.current = false;
    viewRef.current?.focus({ preventScroll: true });
  }, [editing]);

  function read(): string {
    return fieldRef.current?.value ?? value;
  }

  function commit(refocus: boolean) {
    if (doneRef.current) return;
    doneRef.current = true;
    refocusView.current = refocus;
    const next = read();
    setEditing(false);
    onCommit(next);
  }

  function cancel() {
    if (doneRef.current) return;
    doneRef.current = true;
    refocusView.current = true;
    setEditing(false);
    onCancel?.();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    // 한글 조합 중 Enter 는 글자 확정용이라 무시 (Safari 는 keyCode 229 로만 알려준다).
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      cancel();
      return;
    }
    if (e.key === "Enter") {
      if (kind === "multiline") {
        if (e.metaKey || e.ctrlKey) {
          e.preventDefault();
          commit(true);
        }
        return;
      }
      e.preventDefault();
      if (onEnter) {
        doneRef.current = true;
        onEnter(read());
      } else {
        commit(true);
      }
      return;
    }
    if (e.key === "Backspace" && onBackspaceEmpty && read() === "") {
      e.preventDefault();
      doneRef.current = true;
      onBackspaceEmpty();
    }
  }

  if (editing) {
    const common = {
      className: `mpe-input${kind === "multiline" ? " mpe-textarea" : ""}`,
      defaultValue: kind === "number" ? value.replace(/\D/g, "") : value,
      placeholder,
      "aria-label": label,
      onBlur: () => commit(false),
      onKeyDown: handleKeyDown,
    };
    if (kind === "multiline") {
      return (
        <textarea
          {...common}
          ref={(el) => {
            fieldRef.current = el;
          }}
          rows={1}
          onInput={(e) => autosize(e.currentTarget)}
        />
      );
    }
    return (
      <input
        {...common}
        ref={(el) => {
          fieldRef.current = el;
        }}
        type="text"
        inputMode={kind === "number" ? "numeric" : undefined}
        autoComplete="off"
        onInput={
          kind === "number"
            ? (e) => {
                // 숫자만 받는다 (붙여넣은 쉼표, 통화 기호도 빠진다).
                const el = e.currentTarget;
                const digits = el.value.replace(/\D/g, "").slice(0, 12);
                if (digits !== el.value) el.value = digits;
              }
            : undefined
        }
      />
    );
  }

  const empty = value.trim() === "";
  return (
    <span
      ref={viewRef}
      role="button"
      tabIndex={0}
      className={`mpe-edit${block ? " mpe-edit-block" : ""}`}
      aria-label={`${label} 수정. 지금 값: ${empty ? "비어 있음" : value}`}
      onClick={() => setEditing(true)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setEditing(true);
        }
      }}
    >
      {empty ? <span className="mpe-placeholder">{placeholder}</span> : (display ?? value)}
      <span className="mpe-pencil" aria-hidden="true">
        <Pencil size={11} strokeWidth={2.5} />
      </span>
    </span>
  );
}

// 여러 줄 칸은 내용 높이만큼 늘린다 (스크롤 없이 원래 글자처럼 보이게).
// iframe 안 요소라 instanceof 대신 tagName 으로 구분한다.
function autosize(el: HTMLInputElement | HTMLTextAreaElement) {
  if (el.tagName !== "TEXTAREA") return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
}
