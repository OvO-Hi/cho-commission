// 판매 모델 어드민 공용: 같은 translation_key 의 ko/en/jp row 를 한 모델로 묶기, slug 생성.

import type { Language, SaleModelRow, SaleModelStatus } from "@/types/database";

export const LANGS: Language[] = ["ko", "en", "jp"];
export const LANG_LABEL: Record<Language, string> = { ko: "KO", en: "EN", jp: "JP" };
export const CURRENCY: Record<Language, string> = { ko: "₩", en: "$", jp: "¥" };

export type ModelText = {
  name: string;
  description: string;
  included_files: string;
  included_elements: string;
};

export type ModelGroup = {
  key: string; // translation_key
  slug: string;
  rows: Partial<Record<Language, SaleModelRow>>;
  text: Record<Language, ModelText>;
  price: Record<Language, number>;
  status: SaleModelStatus;
  thumbnail_url: string | null;
  image_urls: string[];
  youtube_url: string;
  is_published: boolean;
  order_num: number;
};

export function groupModels(rows: SaleModelRow[]): ModelGroup[] {
  const byKey = new Map<string, SaleModelRow[]>();
  for (const r of rows) {
    const list = byKey.get(r.translation_key) ?? [];
    list.push(r);
    byKey.set(r.translation_key, list);
  }
  const groups: ModelGroup[] = [];
  byKey.forEach((list, key) => {
    const rowMap: Partial<Record<Language, SaleModelRow>> = {};
    for (const r of list) rowMap[r.language] = r;
    const base = rowMap.ko ?? list[0];
    const text = {} as Record<Language, ModelText>;
    const price = {} as Record<Language, number>;
    for (const l of LANGS) {
      const src = rowMap[l] ?? base;
      text[l] = {
        name: src.name,
        description: src.description,
        included_files: src.included_files,
        included_elements: src.included_elements,
      };
      price[l] = rowMap[l]?.price ?? 0;
    }
    groups.push({
      key,
      slug: base.slug,
      rows: rowMap,
      text,
      price,
      status: base.status,
      thumbnail_url: base.thumbnail_url,
      image_urls: base.image_urls ?? [],
      youtube_url: base.youtube_url ?? "",
      is_published: base.is_published,
      order_num: base.order_num,
    });
  });
  return groups.sort((a, b) => a.order_num - b.order_num);
}

// 모델 이름으로 slug 후보를 만든다. 영문/숫자만 남기고, 남는 게 없으면 (한글 이름 등) "model".
export function slugBase(name: string): string {
  const s = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return s.length >= 2 ? s : "model";
}

// taken 에 없는 slug. base, base-2, base-3 ...
export function uniqueSlug(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) {
    const candidate = `${base}-${i}`;
    if (!taken.has(candidate)) return candidate;
  }
}
