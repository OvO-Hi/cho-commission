// 모델 구매 안내(구매 문의 모달) 문구 목업. 세 모델 공통 설정값.
// 2단계에서 관리자가 수정할 수 있게 settings 계열 테이블로 옮기고, getModelPurchaseGuide 내부만
// Supabase 조회로 바꾼다. 연락처 값(X 핸들, 메일 주소)은 여기 두지 않고 기존 settings(sns_x,
// sns_email) 를 lib/site-contact.ts 로 읽는다.
// TODO: en / jp 는 임시 번역. 클라이언트 확정 문구로 교체.

import type { Language } from "@/types/database";

import type { Localized } from "./types";

export type ModelPurchaseGuide = {
  title: string;
  // 문단 단위. 화면에서 <p> 하나씩.
  paragraphs: string[];
  contactHeading: string;
  xLabel: string;
  emailLabel: string;
  closing: string;
};

const MOCK_PURCHASE_GUIDE: Localized<ModelPurchaseGuide> = {
  ko: {
    title: "모델 구매 안내",
    paragraphs: [
      "해당 모델은 1인 한정 판매 모델로, 한 분에게만 판매되며 판매 완료 후 재판매되지 않습니다.",
      "결제 방법은 개별 문의를 통해 안내해 드립니다. 구매를 원하신다면 아래 연락창구로 연락을 주시면 감사드리겠습니다.",
    ],
    contactHeading: "CONTACT",
    xLabel: "X (Twitter)",
    emailLabel: "E-mail",
    closing: "모델에 관심을 가져주셔서 감사합니다!",
  },
  en: {
    title: "Model Purchase Guide",
    paragraphs: [
      "This model is a one-of-a-kind sale. It is sold to only one person and will not be resold after it is sold.",
      "Payment details are provided individually upon inquiry. If you would like to purchase, please reach out through the contact below.",
    ],
    contactHeading: "CONTACT",
    xLabel: "X (Twitter)",
    emailLabel: "E-mail",
    closing: "Thank you for your interest in this model!",
  },
  jp: {
    title: "モデル購入のご案内",
    paragraphs: [
      "こちらのモデルはお一人様限定の販売モデルです。お一人様にのみ販売し、販売完了後の再販はいたしません。",
      "お支払い方法は個別のお問い合わせにてご案内いたします。ご購入をご希望の方は、下記の窓口までご連絡いただけますと幸いです。",
    ],
    contactHeading: "CONTACT",
    xLabel: "X (Twitter)",
    emailLabel: "E-mail",
    closing: "モデルにご関心をお寄せいただき、ありがとうございます！",
  },
};

export async function getModelPurchaseGuide(
  locale: Language,
): Promise<ModelPurchaseGuide> {
  return MOCK_PURCHASE_GUIDE[locale];
}
