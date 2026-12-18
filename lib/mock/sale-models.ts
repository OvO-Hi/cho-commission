// 판매 모델 목업. 2단계에서 getSaleModels / getSaleModelBySlug 내부만 Supabase 조회로 바꾼다.
// 모두 창작 캐릭터. 이미지는 public/mock/models 의 플레이스홀더 SVG.
// TODO: en / jp 는 임시 번역. 확정 문구로 교체.
//
// 포함 파일 / 포함 요소 / 이용 규약은 "한 줄에 한 항목" 여러 줄 텍스트 (lines() 로 합침).
// 2단계 어드민에서 textarea 에 줄바꿈으로 입력하는 값과 같은 모양이다.

import type { Language } from "@/types/database";

import type { Localized, MockSaleModel, SaleModel } from "./types";

const lines = (...items: string[]) => items.join("\n");

// 이용 규약은 세 모델 공통.
const TERMS: Localized<string> = {
  ko: lines(
    "구매자 본인 1인만 사용 가능합니다.",
    "방송, 영상 등 수익 활동에 사용하실 수 있습니다.",
    "모델 데이터의 재판매, 양도, 재배포는 금지합니다.",
    "색상 변경 등 가벼운 수정은 가능하며, 수정본의 배포는 금지합니다.",
    "AI 학습 용도로 사용할 수 없습니다.",
    "프로필 등에 제작자 표기를 부탁드립니다.",
    "데이터 상품 특성상 전달 후 환불은 어렵습니다.",
  ),
  en: lines(
    "Only the purchaser may use the model (one person only).",
    "You may use it for monetized activities such as streams and videos.",
    "Reselling, transferring or redistributing the model data is prohibited.",
    "Light edits such as color changes are allowed, but distributing edited versions is prohibited.",
    "The model may not be used for AI training.",
    "Please credit the creator on your profile or similar.",
    "As a data product, refunds are not possible after delivery.",
  ),
  jp: lines(
    "ご購入者様ご本人お一人のみご利用いただけます。",
    "配信、動画などの収益活動にご利用いただけます。",
    "モデルデータの転売、譲渡、再配布は禁止です。",
    "色変更などの軽い修正は可能ですが、修正版の配布は禁止です。",
    "AI学習の用途にはご利用いただけません。",
    "プロフィールなどへの制作者表記をお願いいたします。",
    "データ商品の特性上、お渡し後の返金はできかねます。",
  ),
};

const mockImages = (key: string) =>
  [1, 2, 3].map((n) => `/mock/models/${key}-${n}.svg`);

const MOCK_SALE_MODELS: MockSaleModel[] = [
  {
    id: "model-bunny-maid",
    slug: "bunny-maid",
    name: {
      ko: "토끼 귀 메이드 소녀 [한정 1점]",
      en: "Bunny Ear Maid Girl [Limited, 1 only]",
      jp: "うさ耳メイド少女 [限定1点]",
    },
    price: { ko: 2200000, en: 1600, jp: 240000 },
    status: "on_sale",
    thumbnail: "/mock/models/momo-1.svg",
    images: mockImages("momo"),
    // TODO: 실제 쇼케이스 영상으로 교체. 지금은 임베드 동작 확인용 공개 영상.
    youtube_url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
    description: {
      ko: "폭신한 토끼 귀와 파스텔 메이드복이 특징인 오리지널 캐릭터 모델입니다. 귀와 리본, 앞치마까지 물리 흔들림을 세밀하게 넣었고, 구매 후 바로 방송에 사용하실 수 있도록 VTube Studio 설정까지 포함되어 있습니다. 한 분께만 판매되는 한정 모델입니다.",
      en: "An original character model featuring fluffy bunny ears and a pastel maid outfit. Detailed physics sway is applied to the ears, ribbons and even the apron, and VTube Studio settings are included so you can start streaming right after purchase. This is a limited model sold to only one person.",
      jp: "ふわふわのうさ耳とパステルカラーのメイド服が特徴のオリジナルキャラクターモデルです。耳やリボン、エプロンまで物理揺れを細かく入れており、ご購入後すぐに配信でお使いいただけるようVTube Studioの設定も同梱しています。お一人様にのみ販売する限定モデルです。",
    },
    included_files: {
      ko: lines(
        "Live2D 모델 데이터 일체(moc3, model3.json, physics3.json, cdi3.json)",
        "텍스처 4096px 2장",
        "VTube Studio 설정 파일",
        "표정 파일(exp3.json) 8종",
        "캐릭터 설정화 PNG",
      ),
      en: lines(
        "Complete Live2D model data (moc3, model3.json, physics3.json, cdi3.json)",
        "2 textures at 4096px",
        "VTube Studio settings file",
        "8 expression files (exp3.json)",
        "Character reference sheet PNG",
      ),
      jp: lines(
        "Live2Dモデルデータ一式(moc3, model3.json, physics3.json, cdi3.json)",
        "テクスチャ 4096px 2枚",
        "VTube Studio設定ファイル",
        "表情ファイル(exp3.json) 8種",
        "キャラクター設定画 PNG",
      ),
    },
    included_elements: {
      ko: lines(
        "머리 XYZ, 몸 XYZ 움직임",
        "눈 깜빡임, 눈동자 추적, 눈썹 변형",
        "입 모양 아이우에오 대응",
        "표정 8종(웃음, 놀람, 울먹, 화남, 홍조, 하트 눈, 별 눈, 어두운 얼굴)",
        "토글 4종(토끼 귀 접기, 헤드드레스 탈착, 안경, 쟁반 들기)",
        "머리카락, 귀, 리본, 앞치마 물리",
      ),
      en: lines(
        "Head XYZ and body XYZ movement",
        "Blinking, eye tracking and eyebrow deformation",
        "Mouth shapes for the A, I, U, E, O vowels",
        "8 expressions (smile, surprise, teary, angry, blush, heart eyes, star eyes, gloomy face)",
        "4 toggles (folded bunny ears, removable headdress, glasses, holding a tray)",
        "Physics for hair, ears, ribbons and apron",
      ),
      jp: lines(
        "頭XYZ、体XYZの動き",
        "まばたき、目線追従、眉の変形",
        "口の形 あいうえお対応",
        "表情8種(笑顔、驚き、涙目、怒り、赤面、ハート目、星目、暗い顔)",
        "トグル4種(うさ耳折りたたみ、ヘッドドレス着脱、メガネ、トレイを持つ)",
        "髪、耳、リボン、エプロンの物理演算",
      ),
    },
    terms: TERMS,
    sort_order: 1,
  },
  {
    id: "model-moon-cat-wizard",
    slug: "moon-cat-wizard",
    name: {
      ko: "달밤 고양이 마법사 소년",
      en: "Moonlit Cat Wizard Boy",
      jp: "月夜の猫魔法使い少年",
    },
    price: { ko: 1800000, en: 1300, jp: 200000 },
    status: "on_sale",
    thumbnail: "/mock/models/sora-1.svg",
    images: mockImages("sora"),
    youtube_url: null,
    description: {
      ko: "커다란 마법사 모자와 고양이 꼬리가 포인트인 오리지널 캐릭터 모델입니다. 망토와 꼬리의 큰 움직임이 방송 화면에서 잘 보이도록 리깅했고, 지팡이 소품을 켜고 끌 수 있습니다.",
      en: "An original character model featuring a big wizard hat and a cat tail. The cape and tail are rigged with large movements so they read well on stream, and the staff prop can be toggled on and off.",
      jp: "大きな魔法使いの帽子と猫のしっぽがポイントのオリジナルキャラクターモデルです。マントとしっぽの大きな動きが配信画面で映えるようにリギングしており、杖の小物はオンとオフを切り替えられます。",
    },
    included_files: {
      ko: lines(
        "Live2D 모델 데이터 일체",
        "텍스처 4096px 2장",
        "VTube Studio 설정 파일",
        "표정 파일 6종",
      ),
      en: lines(
        "Complete Live2D model data",
        "2 textures at 4096px",
        "VTube Studio settings file",
        "6 expression files",
      ),
      jp: lines(
        "Live2Dモデルデータ一式",
        "テクスチャ 4096px 2枚",
        "VTube Studio設定ファイル",
        "表情ファイル 6種",
      ),
    },
    included_elements: {
      ko: lines(
        "머리 XYZ, 몸 XZ 움직임",
        "눈 깜빡임, 눈동자 추적",
        "입 모양 아이우에오 대응",
        "표정 6종",
        "토글 3종(모자 탈착, 지팡이, 꼬리 리본)",
        "머리카락, 모자, 망토, 꼬리 물리",
      ),
      en: lines(
        "Head XYZ and body XZ movement",
        "Blinking and eye tracking",
        "Mouth shapes for the A, I, U, E, O vowels",
        "6 expressions",
        "3 toggles (removable hat, staff, tail ribbon)",
        "Physics for hair, hat, cape and tail",
      ),
      jp: lines(
        "頭XYZ、体XZの動き",
        "まばたき、目線追従",
        "口の形 あいうえお対応",
        "表情6種",
        "トグル3種(帽子着脱、杖、しっぽのリボン)",
        "髪、帽子、マント、しっぽの物理演算",
      ),
    },
    terms: TERMS,
    sort_order: 2,
  },
  {
    id: "model-hamster-sunflower",
    slug: "hamster-sunflower",
    name: {
      ko: "햄스터 귀 해바라기 소녀 [한정 1점]",
      en: "Hamster Ear Sunflower Girl [Limited, 1 only]",
      jp: "ハムスター耳のひまわり少女 [限定1点]",
    },
    price: { ko: 2000000, en: 1450, jp: 220000 },
    status: "sold_out",
    thumbnail: "/mock/models/yuzu-1.svg",
    images: mockImages("yuzu"),
    youtube_url: null,
    description: {
      ko: "해바라기 장식과 볼이 통통한 햄스터 귀가 특징인 오리지널 캐릭터 모델입니다. 판매가 완료된 모델로, 참고용으로 남겨둡니다.",
      en: "An original character model featuring sunflower decorations, chubby cheeks and hamster ears. This model has been sold and is kept here for reference.",
      jp: "ひまわりの飾りと、ほっぺがふっくらしたハムスター耳が特徴のオリジナルキャラクターモデルです。販売済みのモデルのため、参考用として掲載しています。",
    },
    included_files: {
      ko: lines(
        "Live2D 모델 데이터 일체(moc3, model3.json, physics3.json, cdi3.json)",
        "텍스처 4096px 2장",
        "VTube Studio 설정 파일",
        "표정 파일(exp3.json) 7종",
        "캐릭터 설정화 PNG",
      ),
      en: lines(
        "Complete Live2D model data (moc3, model3.json, physics3.json, cdi3.json)",
        "2 textures at 4096px",
        "VTube Studio settings file",
        "7 expression files (exp3.json)",
        "Character reference sheet PNG",
      ),
      jp: lines(
        "Live2Dモデルデータ一式(moc3, model3.json, physics3.json, cdi3.json)",
        "テクスチャ 4096px 2枚",
        "VTube Studio設定ファイル",
        "表情ファイル(exp3.json) 7種",
        "キャラクター設定画 PNG",
      ),
    },
    included_elements: {
      ko: lines(
        "머리 XYZ, 몸 XYZ 움직임",
        "눈 깜빡임, 눈동자 추적, 눈썹 변형",
        "입 모양 아이우에오 대응",
        "표정 7종(웃음, 놀람, 울먹, 볼 부풀리기, 홍조, 반짝 눈, 졸린 얼굴)",
        "토글 4종(해바라기 장식 탈착, 볼 주머니, 해바라기씨 들기, 밀짚모자)",
        "머리카락, 귀, 해바라기 장식, 치마 물리",
      ),
      en: lines(
        "Head XYZ and body XYZ movement",
        "Blinking, eye tracking and eyebrow deformation",
        "Mouth shapes for the A, I, U, E, O vowels",
        "7 expressions (smile, surprise, teary, puffed cheeks, blush, sparkly eyes, sleepy face)",
        "4 toggles (removable sunflower ornament, cheek pouches, holding a sunflower seed, straw hat)",
        "Physics for hair, ears, sunflower ornament and skirt",
      ),
      jp: lines(
        "頭XYZ、体XYZの動き",
        "まばたき、目線追従、眉の変形",
        "口の形 あいうえお対応",
        "表情7種(笑顔、驚き、涙目、ほっぺぷくー、赤面、キラキラ目、眠そうな顔)",
        "トグル4種(ひまわり飾り着脱、ほお袋、ひまわりの種を持つ、麦わら帽子)",
        "髪、耳、ひまわり飾り、スカートの物理演算",
      ),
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
