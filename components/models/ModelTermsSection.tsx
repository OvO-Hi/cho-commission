import type { ReactNode } from "react";

import { getPageMessages } from "@/lib/i18n/page-messages";
import type { ModelTermsData } from "@/lib/models/queries";
import { sanitizeRich } from "@/lib/utils/sanitize";
import type {
  CopyrightColumn,
  CopyrightRule,
  CopyrightRuleValue,
  Language,
} from "@/types/database";

// 표가 실제로 쓰는 행 필드만. copyright_rules 와 model_copyright_rules 둘 다 받는다.
type TableRule = Pick<CopyrightRule, "id" | "label" | "label_en" | "label_jp">;

// 모델 상세 하단의 "이용 규약" 공통 블록 (전체 폭, 항상 펼침).
// 데이터는 모델 판매 전용 테이블(model_term_notices, model_copyright_*). 디자인은 /notice 의
// "공지사항" 번호 목록과 "저작권 범위" 표와 같은 클래스(notice-card / notice-rich / notice-table*) 이고,
// 모바일 표 처리(min-width + 가로 스크롤 + 우측 fade)도 notice-table-wrap 의 기존 미디어 쿼리를 탄다.
//
// 저작권 표 마크업은 app/notice/page.tsx 의 CopyrightTable 과 같다. 그 함수는 notice 페이지 파일
// 안의 로컬 함수라, 기존 페이지를 수정하지 않기 위해 여기서 같은 마크업을 쓴다.
// 2단계에서 notice 페이지 쪽을 이 컴포넌트(CopyrightTable export) 로 합치면 중복이 사라진다.
//
// slots: 어드민 이용 규약 미리보기만 쓰는 자리 (공지 목록 안내, 표의 O X 바로 바꾸기). 공개 페이지는 넘기지 않는다.
export type CopyrightCellRender = (cell: {
  ruleId: number;
  columnId: number;
  allowed: boolean;
  mark: ReactNode;
}) => ReactNode;

export type ModelTermsSlots = {
  wrapNotice?: (node: ReactNode) => ReactNode;
  renderCell?: CopyrightCellRender;
};

export default function ModelTermsSection({
  data,
  locale,
  slots,
}: {
  data: ModelTermsData;
  locale: Language;
  slots?: ModelTermsSlots;
}) {
  const m = getPageMessages(locale);
  const noticeCard = (
    <div className="notice-card">
      {data.noticeHtml.trim() ? (
        <div
          className="notice-rich"
          dangerouslySetInnerHTML={{ __html: sanitizeRich(data.noticeHtml) }}
        />
      ) : (
        <p className="notice-empty">{m.notice_empty}</p>
      )}
    </div>
  );

  return (
    <section className="l2d-section model-terms-section">
      <h2 className="l2d-section-title">{m.model_terms}</h2>

      <div className="model-terms-group">
        <h3 className="model-terms-subtitle">{m.notice_section_notice}</h3>
        {slots?.wrapNotice ? slots.wrapNotice(noticeCard) : noticeCard}
      </div>

      <div className="model-terms-group">
        <h3 className="model-terms-subtitle">{m.notice_section_copyright}</h3>
        <div className="notice-card">
          <CopyrightTable
            rules={data.rules}
            columns={data.columns}
            values={data.values}
            locale={locale}
            renderCell={slots?.renderCell}
          />
        </div>
      </div>
    </section>
  );
}

// 현재 노출 언어에서 열 라벨 추출. label_xx 가 NULL/빈문자열이면 label_ko 로 fallback. (notice 페이지와 동일)
function pickColumnLabel(column: CopyrightColumn, locale: Language): string {
  if (locale === "en") return column.label_en?.trim() || column.label_ko;
  if (locale === "jp") return column.label_jp?.trim() || column.label_ko;
  return column.label_ko;
}

// 행 라벨. copyright_rules.label 이 ko, label_en/jp 가 nullable. (notice 페이지와 동일)
function pickRuleLabel(rule: TableRule, locale: Language): string {
  if (locale === "en") return rule.label_en?.trim() || rule.label;
  if (locale === "jp") return rule.label_jp?.trim() || rule.label;
  return rule.label;
}

export function CopyrightTable({
  rules,
  columns,
  values,
  locale,
  renderCell,
}: {
  rules: TableRule[];
  columns: CopyrightColumn[];
  values: CopyrightRuleValue[];
  locale: Language;
  /** 어드민 미리보기 전용. 없으면 O / X 표시 그대로 */
  renderCell?: CopyrightCellRender;
}) {
  const m = getPageMessages(locale);
  if (rules.length === 0 || columns.length === 0) {
    return <p className="notice-empty">{m.notice_empty}</p>;
  }

  // (rule_id, column_id) → checked. 셀이 없으면 false.
  const valueMap = new Map<string, boolean>();
  for (const v of values) {
    valueMap.set(`${v.rule_id}:${v.column_id}`, v.checked);
  }

  return (
    <div className="notice-table-wrap">
      <table className="notice-table">
        <thead>
          <tr>
            <th aria-hidden />
            {columns.map((c) => (
              <th key={c.id}>{pickColumnLabel(c, locale)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rules.map((rule) => (
            <tr key={rule.id}>
              <th scope="row">{pickRuleLabel(rule, locale)}</th>
              {columns.map((c) => {
                const allowed = valueMap.get(`${rule.id}:${c.id}`) ?? false;
                const mark = allowed ? (
                  <span className="notice-mark notice-mark-o" aria-label={m.notice_cell_yes_aria}>
                    O
                  </span>
                ) : (
                  <span className="notice-mark notice-mark-x" aria-label={m.notice_cell_no_aria}>
                    X
                  </span>
                );
                return (
                  <td key={c.id}>
                    {renderCell
                      ? renderCell({ ruleId: rule.id, columnId: c.id, allowed, mark })
                      : mark}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
