"use client";

import { useMemo, useRef, useState } from "react";

import type { SaveStateNotifier } from "@/components/admin/sample-blocks/save-state";

export type SaveState = "idle" | "saving" | "saved" | "error";

// 상단 "저장 중... / ✓ 저장됨 / 저장 실패" 인디케이터 상태. NoticesManager / PricingManager 의
// saveNotifier 와 같은 동작 (저장됨은 2초 뒤 사라짐).
export function useSaveIndicator(): {
  saveState: SaveState;
  notifier: SaveStateNotifier;
} {
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notifier = useMemo<SaveStateNotifier>(
    () => ({
      notifySaving: () => {
        if (timerRef.current) clearTimeout(timerRef.current);
        setSaveState("saving");
      },
      notifySaved: () => {
        if (timerRef.current) clearTimeout(timerRef.current);
        setSaveState("saved");
        timerRef.current = setTimeout(() => {
          setSaveState((s) => (s === "saved" ? "idle" : s));
        }, 2000);
      },
      notifyError: () => {
        if (timerRef.current) clearTimeout(timerRef.current);
        setSaveState("error");
      },
    }),
    [],
  );

  return { saveState, notifier };
}
