// 협업 작가 목업. 2단계에서 getCollabArtists 내부만 Supabase 조회로 바꾼다.
// en / jp 텍스트는 임시 번역.

import type { Language } from "@/types/database";

import type { CollabArtist, MockCollabArtist } from "./types";

const MOCK_COLLAB_ARTISTS: MockCollabArtist[] = [
  {
    id: "collab-lb",
    category: {
      ko: "디자인 협업",
      en: "Design collaboration",
      jp: "デザインコラボ",
    },
    title: {
      ko: "LB 작가님",
      en: "LB",
      jp: "LB様",
    },
    description: {
      ko: "LB님에게 디자인 패키지를 맡기시고 일러스트 + 리깅을 맡기시면 할인해드립니다.",
      en: "Commission a design package from LB together with illustration + rigging here, and you get a discount.",
      jp: "LB様にデザインパッケージをご依頼のうえ、イラスト + リギングをご依頼いただくと割引いたします。",
    },
    discount_type: "percent",
    discount_value: { ko: 10, en: 10, jp: 10 },
    link_url: "https://x.com/thisisnotyadong/status/2128671516032417808",
    sort_order: 1,
  },
  {
    id: "collab-parkloop",
    category: {
      ko: "3D 배경 협업",
      en: "3D background collaboration",
      jp: "3D背景コラボ",
    },
    title: {
      ko: "박루프 작가님",
      en: "Park Loop",
      jp: "パクループ様",
    },
    description: {
      ko: "박루프님에게 3D 배경을 맡기시고 일러스트 + 리깅을 맡기시면 할인해드립니다.",
      en: "Commission a 3D background from Park Loop together with illustration + rigging here, and you get a discount.",
      jp: "パクループ様に3D背景をご依頼のうえ、イラスト + リギングをご依頼いただくと割引いたします。",
    },
    discount_type: "fixed",
    // TODO: en / jp 할인 금액 미정. 임시값. 확정되면 교체.
    discount_value: { ko: 100000, en: 70, jp: 10000 },
    link_url: "https://artmug.kr/index.php?channel=view&uid=29423",
    sort_order: 2,
  },
];

function resolve(a: MockCollabArtist, lang: Language): CollabArtist {
  return {
    id: a.id,
    category: a.category[lang],
    title: a.title[lang],
    description: a.description[lang],
    discount_type: a.discount_type,
    discount_value: a.discount_value[lang],
    link_url: a.link_url,
    sort_order: a.sort_order,
    language: lang,
  };
}

export async function getCollabArtists(
  locale: Language,
): Promise<CollabArtist[]> {
  return MOCK_COLLAB_ARTISTS.map((a) => resolve(a, locale)).sort(
    (a, b) => a.sort_order - b.sort_order,
  );
}
