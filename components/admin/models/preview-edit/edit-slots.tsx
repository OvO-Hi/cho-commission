"use client";

import { Repeat } from "lucide-react";

import type { ModelDetailSlots } from "@/components/models/ModelDetailView";
import { formatPrice } from "@/lib/i18n/formatPrice";
import { getPageMessages } from "@/lib/i18n/page-messages";
import type { Language } from "@/types/database";

import { LANG_LABEL } from "../model-groups";
import InlineList from "./InlineList";
import InlineText from "./InlineText";
import LockedArea, { Inert } from "./LockedArea";
import type { PreviewEditApi } from "./types";

import "./preview-edit.css";

// 미리보기용 ModelDetailView slots. 공개 상세와 같은 컴포넌트를 그리되 글자 자리만 바로 수정 칸으로 바꾼다.
// 이 파일(과 preview-edit.css) 은 어드민 모델 편집에서만 불러오므로 공개 페이지에는 실리지 않는다.
//
// 바로 수정: 판매 상태 배지(눌러서 전환), 이름, 가격(미리보기 언어의 통화), 소개, 포함 파일과 포함 요소 항목.
// 수정 안 함: 이미지와 영상(편집 화면), 구매 문의(구매 안내 문구 메뉴), 이용 규약(이용 규약 메뉴),
//             상단 줄과 목록으로 링크(눌러도 동작 없음).

export function buildEditSlots({
  lang,
  api,
  hasMedia,
  onGoToImages,
}: {
  lang: Language;
  api: PreviewEditApi;
  hasMedia: boolean;
  onGoToImages: () => void;
}): ModelDetailSlots {
  const m = getPageMessages(lang);
  const text = api.getText(lang);
  const price = api.getPrice(lang);
  const statusLabel = api.status === "on_sale" ? m.model_status_on_sale : m.model_status_sold_out;

  return {
    status: (
      <button
        type="button"
        className={`model-badge model-badge-${api.status === "on_sale" ? "on-sale" : "sold-out"} mpe-badge`}
        title="눌러서 판매중과 판매완료를 바꿉니다"
        aria-label={`판매 상태: ${statusLabel}. 눌러서 바꿉니다`}
        onClick={api.toggleStatus}
      >
        {statusLabel}
        <span className="mpe-pencil" aria-hidden="true">
          <Repeat size={11} strokeWidth={2.5} />
        </span>
      </button>
    ),
    name: (
      <InlineText
        value={text.name}
        placeholder="모델 이름"
        label="모델 이름"
        onCommit={(v) => api.updateText(lang, { name: v })}
      />
    ),
    price: (
      <InlineText
        kind="number"
        value={price === null ? "" : String(price)}
        display={price === null ? undefined : formatPrice(price, lang)}
        placeholder="가격 입력"
        label={`${LANG_LABEL[lang]} 가격`}
        onCommit={(v) => {
          const digits = v.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 12);
          api.setPrice(lang, digits === "" ? null : Number(digits));
        }}
      />
    ),
    description: (
      <InlineText
        kind="multiline"
        block
        value={text.description}
        placeholder="모델 소개 입력"
        label="모델 소개"
        onCommit={(v) => api.updateText(lang, { description: v })}
      />
    ),
    files: (
      <InlineList
        label="포함 파일"
        items={text.files}
        onChange={(files) => api.updateText(lang, { files })}
      />
    ),
    elements: (
      <InlineList
        label="포함 요소"
        items={text.elements}
        onChange={(elements) => api.updateText(lang, { elements })}
      />
    ),
    wrap: {
      topbar: (node) => <Inert contents>{node}</Inert>,
      backLink: (node) => <Inert contents>{node}</Inert>,
      gallery: (node) => (
        <LockedArea
          message="이미지는 편집 화면에서 변경할 수 있습니다."
          action={{ label: "이미지 구역으로 이동", onClick: onGoToImages }}
        >
          {node}
          {!hasMedia && <div className="mpe-gallery-empty">등록된 이미지가 없습니다.</div>}
        </LockedArea>
      ),
      inquiry: (node) => (
        <LockedArea compact message="구매 문의 안내는 구매 안내 문구 메뉴에서 수정할 수 있습니다.">
          {node}
        </LockedArea>
      ),
      terms: (node) => (
        <LockedArea message="이용 규약은 이용 규약 메뉴에서 수정할 수 있습니다.">{node}</LockedArea>
      ),
    },
  };
}
