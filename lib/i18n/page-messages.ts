// 사용자 페이지 (Live2D / Illust / Notice / Sample) 와 공통 UI 칩(BackToTop /
// CommissionFormCTA / "← 메인으로") 의 정적 텍스트 i18n.
//
// 폼 전용 매핑(form-messages.ts) 과 분리해 도메인별로 정리. fallback 인프라 불필요
// — ko/en/jp 세 언어 모두 항상 채워져 있음.
//
// 가격/공지/작업 과정 등 어드민이 DB 에서 관리하는 텍스트는 여기 들어오지 않는다.
// (해당 텍스트는 row-per-language 패턴 + fetchListWithFallback 으로 처리.)

import type { Language } from "@/types/database";

export type PageMessages = {
  // 공통 chrome
  back_to_main: string;
  back_to_main_aria: string;
  back_to_apply: string;
  back_to_apply_aria: string;
  top_button_text: string;
  top_button_aria: string;
  form_cta_text: string;
  form_cta_aria: string;

  // 페이지 부제목
  live2d_subtitle: string;
  illust_subtitle: string;
  notice_subtitle: string;

  // 샘플 CTA / 슬롯
  view_samples: string;
  available_slots: string;
  slot_status_list_aria: string;
  slot_open: string;
  slot_closed: string;

  // 섹션 헤더 (Live2D / Illust 공유)
  section_process: string;
  section_type: string;
  section_price: string;
  section_form: string;

  // 안내/빈상태
  process_revision_note: string;
  price_preparing: string;
  status_closed: string;
  status_no_slots: string;
  status_all_filled: string;

  // Notice 섹션 헤더
  notice_section_intro: string;
  notice_section_notice: string;
  notice_section_copyright: string;
  notice_section_refund: string;
  notice_empty: string;
  notice_apply_live2d: string;
  notice_apply_illust: string;
  notice_cell_yes_aria: string;
  notice_cell_no_aria: string;

  // 샘플 페이지
  live2d_sample_title: string;
  illust_sample_title: string;

  // 제출 완료 페이지
  submission_complete_title: string;
  submission_complete_sub: string;
  submission_title: string;
  attached_images_label: string;


  // 협업 작가 코너 (Live2D)
  collab_section_title: string;
  collab_section_sub: string;
  collab_discount_label: string;
  collab_view_artist: string;
  collab_select: string;
  collab_applied_label: string;
  collab_applies_to: string;
  collab_clear_all: string;
  collab_original_price: string;
  collab_discounted_price: string;

  // 모델 판매 (상단 메뉴 라벨은 다른 메뉴처럼 영어 고정 "Model" 이라 여기 없음)
  models_title: string;
  models_subtitle: string;
  models_empty: string;
  model_status_on_sale: string;
  model_status_sold_out: string;
  model_back_to_list: string;
  model_description: string;
  model_included_files: string;
  model_included_elements: string;
  model_terms: string;
  model_terms_expand: string;
  model_terms_collapse: string;
  model_inquiry: string;
  model_inquiry_body: string;
  model_sold_out_note: string;
  model_gallery_aria: string;
  model_video_title: string;
  modal_close: string;
  model_copy_hint: string;
  model_copied: string;
};

export const pageMessages: Record<Language, PageMessages> = {
  ko: {
    back_to_main: "← 메인으로",
    back_to_main_aria: "메인으로 돌아가기",
    back_to_apply: "← 신청 페이지로 돌아가기",
    back_to_apply_aria: "신청 페이지로 돌아가기",
    top_button_text: "TOP",
    top_button_aria: "맨 위로",
    form_cta_text: "📝 신청서 작성하기 ↓",
    form_cta_aria: "신청서로 이동",

    live2d_subtitle: "버츄얼 리깅 커미션 안내",
    illust_subtitle: "일러스트 커미션 안내",
    notice_subtitle: "커미션 신청 전 꼭 확인해 주세요.",

    view_samples: "샘플 보러가기 →",
    available_slots: "신청 가능 슬롯",
    slot_status_list_aria: "신청 가능 슬롯 현황",
    slot_open: "모집중",
    slot_closed: "닫힘",

    section_process: "작업 과정",
    section_type: "작업 타입 안내",
    section_price: "가격 안내",
    section_form: "신청서 작성",

    process_revision_note: "* 총 2회 수정이 가능하니 참고해주시길 바랍니다.",
    price_preparing: "가격 정보가 준비 중입니다.",
    status_closed: "지금은 신청을 받고 있지 않아요",
    status_no_slots: "모집중인 슬롯이 없어요",
    status_all_filled: "모든 슬롯이 마감되었어요",

    notice_section_intro: "자기소개",
    notice_section_notice: "공지사항",
    notice_section_copyright: "저작권 범위",
    notice_section_refund: "환불 안내",
    notice_empty: "준비 중입니다.",
    notice_apply_live2d: "Live2D 신청하기",
    notice_apply_illust: "Illust 신청하기",
    notice_cell_yes_aria: "허용",
    notice_cell_no_aria: "불가",

    live2d_sample_title: "Live2D 샘플",
    illust_sample_title: "Illust 샘플",

    submission_complete_title: "제출이 완료되었습니다",
    submission_complete_sub:
      "빠른 시일 내에 적어주신 연락처로 답변드리겠습니다",
    submission_title: "신청 내역",
    attached_images_label: "첨부 이미지",

    collab_section_title: "협업 작가",
    collab_section_sub: "함께 신청하시면 할인을 받으실 수 있습니다.",
    collab_discount_label: "동시 신청 할인",
    collab_view_artist: "작가님 보러가기 →",
    collab_select: "선택하기",
    collab_applied_label: "협업 할인 적용 중",
    collab_applies_to: "일러스트 + 리깅 가격에 적용됩니다",
    collab_clear_all: "전체 해제",
    collab_original_price: "할인 전 가격",
    collab_discounted_price: "할인 적용 가격",

    models_title: "모델 판매",
    models_subtitle: "바로 사용할 수 있는 Live2D 모델을 판매합니다.",
    models_empty: "지금은 판매 중인 모델이 없습니다.",
    model_status_on_sale: "판매중",
    model_status_sold_out: "판매완료",
    model_back_to_list: "← 목록으로",
    model_description: "모델 소개",
    model_included_files: "포함 파일",
    model_included_elements: "포함 요소",
    model_terms: "이용 규약",
    model_terms_expand: "펼치기",
    model_terms_collapse: "접기",
    model_inquiry: "구매 문의",
    model_inquiry_body:
      "아래 연락처로 원하시는 모델 이름을 적어 문의해 주세요. 결제 방법과 파일 전달 일정은 문의 후 안내해 드립니다.",
    model_sold_out_note: "판매가 완료된 모델이라 구매 문의를 받지 않습니다.",
    model_gallery_aria: "모델 이미지",
    model_video_title: "모델 소개 영상",
    modal_close: "닫기",
    model_copy_hint: "누르면 메일 주소가 복사됩니다",
    model_copied: "복사되었습니다",
  },

  en: {
    back_to_main: "← Back to home",
    back_to_main_aria: "Back to home",
    back_to_apply: "← Back to application",
    back_to_apply_aria: "Back to application",
    top_button_text: "TOP",
    top_button_aria: "Back to top",
    form_cta_text: "📝 Fill out application ↓",
    form_cta_aria: "Go to application form",

    live2d_subtitle: "Virtual rigging commission",
    illust_subtitle: "Illustration commission",
    notice_subtitle: "Please read before applying.",

    view_samples: "View samples →",
    available_slots: "Available slots",
    slot_status_list_aria: "Slot availability",
    slot_open: "Open",
    slot_closed: "Closed",

    section_process: "Work process",
    section_type: "Work types",
    section_price: "Prices",
    section_form: "Application form",

    process_revision_note:
      "* Please note that revisions are possible up to 2 times.",
    price_preparing: "Price information is being prepared.",
    status_closed: "We are not accepting applications at the moment.",
    status_no_slots: "There are no open slots.",
    status_all_filled: "All slots are filled.",

    notice_section_intro: "About",
    notice_section_notice: "Notice",
    notice_section_copyright: "Copyright scope",
    notice_section_refund: "Refund policy",
    notice_empty: "Coming soon.",
    notice_apply_live2d: "Apply for Live2D",
    notice_apply_illust: "Apply for Illust",
    notice_cell_yes_aria: "Allowed",
    notice_cell_no_aria: "Not allowed",

    live2d_sample_title: "Live2D Samples",
    illust_sample_title: "Illust Samples",

    submission_complete_title: "Your application has been submitted",
    submission_complete_sub:
      "We will get back to you at the contact you provided as soon as possible.",
    submission_title: "Submission details",
    attached_images_label: "Attached images",

    collab_section_title: "Collaborating artists",
    collab_section_sub: "Apply together and get a discount.",
    collab_discount_label: "Bundle discount",
    collab_view_artist: "View artist →",
    collab_select: "Select",
    collab_applied_label: "Collab discount applied",
    collab_applies_to: "Applies to the illustration + rigging price",
    collab_clear_all: "Clear all",
    collab_original_price: "Original price",
    collab_discounted_price: "Discounted price",

    models_title: "Models",
    models_subtitle: "Ready to use Live2D models for sale.",
    models_empty: "No models are available right now.",
    model_status_on_sale: "On sale",
    model_status_sold_out: "Sold out",
    model_back_to_list: "← Back to models",
    model_description: "About this model",
    model_included_files: "Included files",
    model_included_elements: "Included features",
    model_terms: "Terms of use",
    model_terms_expand: "Show more",
    model_terms_collapse: "Show less",
    model_inquiry: "Purchase inquiry",
    model_inquiry_body:
      "Please contact us below with the name of the model you want. We will explain payment and file delivery after your inquiry.",
    model_sold_out_note:
      "This model is sold out, so purchase inquiries are closed.",
    model_gallery_aria: "Model images",
    model_video_title: "Model showcase video",
    modal_close: "Close",
    model_copy_hint: "Click to copy the email address",
    model_copied: "Copied",
  },

  jp: {
    back_to_main: "← トップへ戻る",
    back_to_main_aria: "トップへ戻る",
    back_to_apply: "← 申請ページへ戻る",
    back_to_apply_aria: "申請ページへ戻る",
    top_button_text: "TOP",
    top_button_aria: "ページ上部へ",
    form_cta_text: "📝 申請フォームへ ↓",
    form_cta_aria: "申請フォームへ移動",

    live2d_subtitle: "バーチャルリギングのご依頼",
    illust_subtitle: "イラスト依頼のご案内",
    notice_subtitle: "申請前に必ずご確認ください。",

    view_samples: "サンプルを見る →",
    available_slots: "受付可能スロット",
    slot_status_list_aria: "受付可能スロットの状況",
    slot_open: "受付中",
    slot_closed: "受付終了",

    section_process: "制作の流れ",
    section_type: "プラン詳細",
    section_price: "料金",
    section_form: "申請フォーム",

    process_revision_note: "* 修正は合計2回まで可能ですのでご参考ください。",
    price_preparing: "料金情報は準備中です。",
    status_closed: "現在、申請を受け付けておりません。",
    status_no_slots: "受付中のスロットがありません。",
    status_all_filled: "すべてのスロットが埋まりました。",

    notice_section_intro: "自己紹介",
    notice_section_notice: "お知らせ",
    notice_section_copyright: "著作権の範囲",
    notice_section_refund: "返金について",
    notice_empty: "準備中です。",
    notice_apply_live2d: "Live2Dに申請する",
    notice_apply_illust: "イラストに申請する",
    notice_cell_yes_aria: "可",
    notice_cell_no_aria: "不可",

    live2d_sample_title: "Live2Dサンプル",
    illust_sample_title: "イラストサンプル",

    submission_complete_title: "申請が完了しました",
    submission_complete_sub:
      "ご記入いただいた連絡先に、できるだけ早くご連絡いたします。",
    submission_title: "申請内容",
    attached_images_label: "添付画像",

    collab_section_title: "コラボ作家",
    collab_section_sub: "一緒にお申し込みいただくと割引が受けられます。",
    collab_discount_label: "同時申込割引",
    collab_view_artist: "作家様を見る →",
    collab_select: "選択する",
    collab_applied_label: "コラボ割引適用中",
    collab_applies_to: "イラスト + リギングの料金に適用されます",
    collab_clear_all: "すべて解除",
    collab_original_price: "割引前の価格",
    collab_discounted_price: "割引後の価格",

    models_title: "モデル販売",
    models_subtitle: "すぐに使えるLive2Dモデルを販売しています。",
    models_empty: "現在販売中のモデルはありません。",
    model_status_on_sale: "販売中",
    model_status_sold_out: "完売",
    model_back_to_list: "← 一覧へ戻る",
    model_description: "モデル紹介",
    model_included_files: "同梱ファイル",
    model_included_elements: "含まれる要素",
    model_terms: "利用規約",
    model_terms_expand: "すべて表示",
    model_terms_collapse: "閉じる",
    model_inquiry: "購入のお問い合わせ",
    model_inquiry_body:
      "ご希望のモデル名を添えて、下記の連絡先までお問い合わせください。お支払い方法とファイルのお渡し日程は、お問い合わせ後にご案内いたします。",
    model_sold_out_note:
      "このモデルは完売のため、購入のお問い合わせは受け付けておりません。",
    model_gallery_aria: "モデル画像",
    model_video_title: "モデル紹介動画",
    modal_close: "閉じる",
    model_copy_hint: "クリックでメールアドレスをコピーします",
    model_copied: "コピーしました",
  },
};

export function getPageMessages(locale: Language): PageMessages {
  return pageMessages[locale];
}

// 슬롯 개수 뱃지 — locale 마다 단위가 달라 (KO "2개" / EN "2" / JP "2件") 헬퍼로 캡슐화.
export function formatSlotCount(locale: Language, n: number): string {
  if (locale === "ko") return `${n}개`;
  if (locale === "jp") return `${n}件`;
  return `${n}`;
}

// 개별 슬롯 aria-label — locale 마다 형식과 콜론이 다름.
//   KO: "슬롯 1: 모집중"
//   EN: "Slot 1: Open"
//   JP: "スロット1：受付中"
export function formatSlotItemAria(
  locale: Language,
  n: number,
  filled: boolean,
): string {
  const m = getPageMessages(locale);
  const status = filled ? m.slot_closed : m.slot_open;
  if (locale === "ko") return `슬롯 ${n}: ${status}`;
  if (locale === "jp") return `スロット${n}：${status}`;
  return `Slot ${n}: ${status}`;
}

// 첨부 이미지 alt — heading 은 복수형("Attached images") 이지만 alt 는 단수형이
// 자연스러워 별도 처리. KO/JP 는 단·복수 구분이 없어 heading 라벨과 같은 어휘 사용.
//   KO: "첨부 이미지 1"
//   EN: "Attached image 1"
//   JP: "添付画像 1"
export function formatAttachmentAlt(locale: Language, n: number): string {
  if (locale === "en") return `Attached image ${n}`;
  const m = getPageMessages(locale);
  return `${m.attached_images_label} ${n}`;
}

// 모델 이미지 alt / 썸네일 버튼 aria.
//   KO: "모모 이미지 1" / "이미지 1 보기"
//   EN: "Momo image 1" / "Show image 1"
//   JP: "モモ 画像1" / "画像1を表示"
export function formatModelImageAlt(
  locale: Language,
  name: string,
  n: number,
): string {
  if (locale === "en") return `${name} image ${n}`;
  if (locale === "jp") return `${name} 画像${n}`;
  return `${name} 이미지 ${n}`;
}

export function formatModelThumbAria(locale: Language, n: number): string {
  if (locale === "en") return `Show image ${n}`;
  if (locale === "jp") return `画像${n}を表示`;
  return `이미지 ${n} 보기`;
}

// 요약 줄의 할인 내용. 예) KO "10% + ₩100,000 할인" / EN "10% + $70 off" / JP "10% + ¥10,000 割引"
export function formatCollabDiscountText(
  locale: Language,
  parts: string[],
): string {
  const joined = parts.join(" + ");
  if (locale === "en") return `${joined} off`;
  if (locale === "jp") return `${joined} 割引`;
  return `${joined} 할인`;
}
