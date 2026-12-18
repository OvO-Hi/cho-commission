// 판매 모델 목업. 2단계에서 getSaleModels / getSaleModelBySlug 내부만 Supabase 조회로 바꾼다.
// 이미지는 public/mock/models 의 플레이스홀더 SVG, 이름/설명/규약은 임시 문구.

import type { Language } from "@/types/database";

import type { MockSaleModel, SaleModel } from "./types";

const TERMS_KO = `1. 구매한 모델은 구매자 본인의 방송, 영상, SNS 활동에 사용할 수 있습니다.
2. 모델 파일의 재배포, 재판매, 공유는 금지됩니다.
3. 모델의 디자인을 그대로 굿즈 등 상업 상품으로 제작하려면 별도 문의가 필요합니다.
4. 색 변경 등 간단한 수정은 자유롭게 하실 수 있으나, 수정본도 재배포는 금지됩니다.
5. 정치, 종교, 혐오 등 특정 목적의 활동에는 사용할 수 없습니다.
6. 디지털 상품 특성상 파일 전달 후에는 환불이 어렵습니다.
7. 크레딧 표기(일러스트, 리깅: STUDIO CHO)를 부탁드립니다.
8. 규약은 사정에 따라 변경될 수 있으며, 변경 시 공지합니다.`;

const TERMS_EN = `1. You may use the purchased model for your own streams, videos and social media.
2. Redistributing, reselling or sharing the model files is prohibited.
3. Please contact us separately before making goods or other commercial products with the design.
4. Simple edits such as color changes are allowed, but edited files may not be redistributed either.
5. The model may not be used for political, religious or hateful activities.
6. As a digital product, refunds are not possible once the files have been delivered.
7. Please credit the work (Illustration and rigging: STUDIO CHO).
8. These terms may change, and any change will be announced.`;

const TERMS_JP = `1. ご購入のモデルは、ご本人の配信、動画、SNS活動にご利用いただけます。
2. モデルファイルの再配布、転売、共有は禁止です。
3. デザインをグッズなどの商用商品に使用する場合は、別途お問い合わせください。
4. 色変更などの簡単な修正は自由ですが、修正したファイルの再配布も禁止です。
5. 政治、宗教、差別など特定目的の活動にはご利用いただけません。
6. デジタル商品のため、ファイルお渡し後の返金はできかねます。
7. クレジット表記(イラスト、リギング: STUDIO CHO)をお願いいたします。
8. 規約は事情により変更される場合があり、変更時はお知らせいたします。`;

const TERMS = { ko: TERMS_KO, en: TERMS_EN, jp: TERMS_JP };

const FILES = {
  ko: ["Live2D 모델 파일 (.moc3, .model3.json)", "PSD 원본", "VTube Studio 설정 파일"],
  en: ["Live2D model files (.moc3, .model3.json)", "Original PSD", "VTube Studio settings"],
  jp: ["Live2Dモデルファイル (.moc3, .model3.json)", "PSD原本", "VTube Studio設定ファイル"],
};

const mockImages = (key: string) => [1, 2, 3].map((n) => `/mock/models/${key}-${n}.svg`);

const MOCK_SALE_MODELS: MockSaleModel[] = [
  {
    id: "model-momo",
    slug: "momo",
    name: { ko: "모모", en: "Momo", jp: "モモ" },
    price: { ko: 450000, en: 330, jp: 48000 },
    status: "on_sale",
    thumbnail: "/mock/models/momo-1.svg",
    images: mockImages("momo"),
    // TODO: 실제 쇼케이스 영상으로 교체. 지금은 임베드 동작 확인용 공개 영상.
    youtube_url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
    description: {
      ko: "분홍 리본이 포인트인 밝은 분위기의 모델입니다. 표정과 손동작이 풍부해 잡담 방송에 잘 어울려요.",
      en: "A bright model with a pink ribbon accent. Rich expressions and hand motions make it great for chatting streams.",
      jp: "ピンクのリボンがポイントの明るい雰囲気のモデルです。表情と手の動きが豊かで、雑談配信にぴったりです。",
    },
    included_files: FILES,
    included_elements: {
      ko: ["표정 8종", "손동작 4종", "의상 2벌", "머리 물리 연산"],
      en: ["8 expressions", "4 hand poses", "2 outfits", "Hair physics"],
      jp: ["表情8種", "手の動き4種", "衣装2着", "髪の物理演算"],
    },
    terms: TERMS,
    sort_order: 1,
  },
  {
    id: "model-sora",
    slug: "sora",
    name: { ko: "소라", en: "Sora", jp: "ソラ" },
    price: { ko: 380000, en: 280, jp: 40000 },
    status: "on_sale",
    thumbnail: "/mock/models/sora-1.svg",
    images: mockImages("sora"),
    youtube_url: null,
    description: {
      ko: "민트 톤의 차분한 모델입니다. 노래 방송이나 ASMR 처럼 잔잔한 콘텐츠에 잘 어울려요.",
      en: "A calm, mint toned model. It suits gentle content such as singing streams or ASMR.",
      jp: "ミントトーンの落ち着いたモデルです。歌配信やASMRなど、穏やかなコンテンツに合います。",
    },
    included_files: FILES,
    included_elements: {
      ko: ["표정 6종", "손동작 2종", "의상 1벌", "눈 깜빡임과 립싱크"],
      en: ["6 expressions", "2 hand poses", "1 outfit", "Blinking and lip sync"],
      jp: ["表情6種", "手の動き2種", "衣装1着", "まばたきとリップシンク"],
    },
    terms: TERMS,
    sort_order: 2,
  },
  {
    id: "model-yuzu",
    slug: "yuzu",
    name: { ko: "유즈", en: "Yuzu", jp: "ユズ" },
    price: { ko: 420000, en: 310, jp: 45000 },
    status: "sold_out",
    thumbnail: "/mock/models/yuzu-1.svg",
    images: mockImages("yuzu"),
    youtube_url: null,
    description: {
      ko: "노란 후드가 귀여운 활발한 모델입니다. 게임 방송에서 리액션이 잘 보이도록 움직임을 크게 잡았어요.",
      en: "An energetic model with a cute yellow hoodie. Movements are large so reactions read well on gaming streams.",
      jp: "黄色いフードがかわいい元気なモデルです。ゲーム配信でリアクションが映えるよう、動きを大きくしています。",
    },
    included_files: FILES,
    included_elements: {
      ko: ["표정 10종", "손동작 4종", "의상 2벌", "후드 착용 토글"],
      en: ["10 expressions", "4 hand poses", "2 outfits", "Hood toggle"],
      jp: ["表情10種", "手の動き4種", "衣装2着", "フード着脱切り替え"],
    },
    terms: TERMS,
    sort_order: 3,
  },
];

function resolve(m: MockSaleModel, lang: Language): SaleModel {
  return {
    id: m.id,
    slug: m.slug,
    name: m.name[lang],
    price: m.price[lang],
    status: m.status,
    thumbnail: m.thumbnail,
    images: m.images,
    youtube_url: m.youtube_url,
    description: m.description[lang],
    included_files: m.included_files[lang],
    included_elements: m.included_elements[lang],
    terms: m.terms[lang],
    sort_order: m.sort_order,
    language: lang,
  };
}

export async function getSaleModels(locale: Language): Promise<SaleModel[]> {
  return MOCK_SALE_MODELS.map((m) => resolve(m, locale)).sort(
    (a, b) => a.sort_order - b.sort_order,
  );
}

export async function getSaleModelBySlug(
  slug: string,
  locale: Language,
): Promise<SaleModel | null> {
  const found = MOCK_SALE_MODELS.find((m) => m.slug === slug);
  return found ? resolve(found, locale) : null;
}
