"use client";

import { useEffect, useRef } from "react";

import { setDirtyState } from "@/lib/admin/dirty-store";

// 저장 전 이탈 경고. 기존 매니저(NoticesManager / PricingManager 등)가 각자 넣던 두 가지를 묶었다.
//   1) 새로고침, 탭 닫기: beforeunload 브라우저 경고
//   2) 사이드바 메뉴 이동: dirty-store 에 개수와 저장 콜백 등록 → AdminSidebar 가 가드 모달
export function useDirtyGuard(dirtyCount: number, save: () => Promise<void>) {
  // 매 렌더 새 클로저인 save 를 ref 로 들고 있어 등록을 dirtyCount 변화 때만 갱신한다.
  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    if (dirtyCount === 0) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "변경사항이 저장되지 않았습니다. 페이지를 떠나시겠습니까?";
      return e.returnValue;
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirtyCount]);

  useEffect(() => {
    if (dirtyCount === 0) {
      setDirtyState(null);
      return;
    }
    setDirtyState({ count: dirtyCount, save: () => saveRef.current() });
    return () => setDirtyState(null);
  }, [dirtyCount]);
}
