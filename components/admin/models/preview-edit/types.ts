import type { Language, SaleModelStatus } from "@/types/database";

import type { LineItem } from "../LineListEditor";

// 미리보기 바로 수정이 고치는 언어별 글 (편집 화면의 폼 상태와 같은 모양).
export type EditableText = {
  name: string;
  description: string;
  files: LineItem[];
  elements: LineItem[];
};

// 미리보기가 편집 화면의 상태를 읽고 바꾸는 통로. 상태는 ModelEditor 하나뿐이고 미리보기는 이걸로만 고친다.
export type PreviewEditApi = {
  getText: (lang: Language) => EditableText;
  getPrice: (lang: Language) => number | null;
  status: SaleModelStatus;
  updateText: (lang: Language, patch: Partial<EditableText>) => void;
  setPrice: (lang: Language, value: number | null) => void;
  toggleStatus: () => void;
};
