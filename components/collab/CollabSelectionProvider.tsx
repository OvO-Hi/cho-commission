"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  readCollabSelection,
  writeCollabSelection,
} from "@/lib/collab/selection-store";

// Live2D 페이지에서 협업 작가 섹션(선택) 과 가격표(할인 표시) 가 같은 선택 상태를
// 공유하도록 묶는 컨텍스트. 상태 원본은 sessionStorage (lib/collab/selection-store).
//
// validIds: 현재 목록에 있는 작가 id. 저장된 값 중 목록에서 빠진 id 는 버린다.
// value + onChange 를 넘기면 바깥 상태를 쓰고 sessionStorage 는 읽지도 쓰지도 않는다
// (어드민 협업 작가 미리보기 전용. 눌러 본 선택이 실제 신청서로 따라가지 않게).

type CollabSelectionValue = {
  selectedIds: string[];
  isSelected: (id: string) => boolean;
  toggle: (id: string) => void;
  clear: () => void;
};

const CollabSelectionContext = createContext<CollabSelectionValue | null>(null);

export default function CollabSelectionProvider({
  validIds,
  value,
  onChange,
  children,
}: {
  validIds: string[];
  value?: string[];
  onChange?: (ids: string[]) => void;
  children: ReactNode;
}) {
  if (value !== undefined && onChange) {
    return (
      <ControlledSelection validIds={validIds} value={value} onChange={onChange}>
        {children}
      </ControlledSelection>
    );
  }
  return <StoredSelection validIds={validIds}>{children}</StoredSelection>;
}

// 방문자용: 선택 원본은 sessionStorage.
function StoredSelection({
  validIds,
  children,
}: {
  validIds: string[];
  children: ReactNode;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const validKey = validIds.join("|");

  // sessionStorage 는 클라이언트에서만 읽을 수 있어 mount 후에 복원한다.
  useEffect(() => {
    const valid = new Set(validKey ? validKey.split("|") : []);
    const restored = readCollabSelection().filter((id) => valid.has(id));
    setSelectedIds(restored);
    writeCollabSelection(restored);
  }, [validKey]);

  const update = useCallback((next: string[]) => {
    setSelectedIds(next);
    writeCollabSelection(next);
  }, []);

  // 이전 상태 기준으로 계산해 빠르게 연달아 눌러도 선택이 덮이지 않게 한다.
  const toggle = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((v) => v !== id)
        : [...prev, id];
      writeCollabSelection(next);
      return next;
    });
  }, []);

  const clear = useCallback(() => update([]), [update]);

  const value = useMemo<CollabSelectionValue>(
    () => ({
      selectedIds,
      isSelected: (id) => selectedIds.includes(id),
      toggle,
      clear,
    }),
    [selectedIds, toggle, clear],
  );

  return (
    <CollabSelectionContext.Provider value={value}>
      {children}
    </CollabSelectionContext.Provider>
  );
}

// 미리보기용: 바깥 상태. 목록에 없는 id(비공개로 바뀐 작가 등) 는 보이는 선택에서 뺀다.
function ControlledSelection({
  validIds,
  value,
  onChange,
  children,
}: {
  validIds: string[];
  value: string[];
  onChange: (ids: string[]) => void;
  children: ReactNode;
}) {
  const validKey = validIds.join("|");
  const selectedIds = useMemo(() => {
    const valid = new Set(validKey ? validKey.split("|") : []);
    return value.filter((id) => valid.has(id));
  }, [value, validKey]);

  const ctx = useMemo<CollabSelectionValue>(
    () => ({
      selectedIds,
      isSelected: (id) => selectedIds.includes(id),
      toggle: (id) =>
        onChange(
          selectedIds.includes(id)
            ? selectedIds.filter((v) => v !== id)
            : [...selectedIds, id],
        ),
      clear: () => onChange([]),
    }),
    [selectedIds, onChange],
  );

  return (
    <CollabSelectionContext.Provider value={ctx}>
      {children}
    </CollabSelectionContext.Provider>
  );
}

// Provider 밖(예: 협업 작가 목록이 비어 Provider 를 안 씌운 경우) 에서는
// 선택 없음으로 동작해 가격표가 원래 금액 그대로 보인다.
const EMPTY: CollabSelectionValue = {
  selectedIds: [],
  isSelected: () => false,
  toggle: () => {},
  clear: () => {},
};

export function useCollabSelection(): CollabSelectionValue {
  return useContext(CollabSelectionContext) ?? EMPTY;
}
