// 선택한 협업 작가 id 목록을 sessionStorage 에 보관한다.
//
// 신청서 제출 내역도 sessionStorage 로 완료 페이지에 넘기는 기존 방식과 맞췄다.
// 탭을 닫으면 사라지고, 같은 탭에서 페이지를 옮겨 다녀도 유지된다.
// 신청서(Live2DCommissionForm) 의 "협업 작가" 항목도 같은 상태(CollabSelectionProvider) 를 쓴다.

export const COLLAB_SELECTION_KEY = "live2d_collab_selection";

export function readCollabSelection(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(COLLAB_SELECTION_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === "string")
      : [];
  } catch {
    return [];
  }
}

export function writeCollabSelection(ids: readonly string[]): void {
  if (typeof window === "undefined") return;
  try {
    if (ids.length === 0) sessionStorage.removeItem(COLLAB_SELECTION_KEY);
    else sessionStorage.setItem(COLLAB_SELECTION_KEY, JSON.stringify(ids));
  } catch (err) {
    console.error("[collab] sessionStorage save failed:", err);
  }
}
