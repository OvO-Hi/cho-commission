import { getPageMessages } from "@/lib/i18n/page-messages";
import type { CommonTermsData } from "@/lib/notice/common-terms";
import { sanitizeRich } from "@/lib/utils/sanitize";
import type {
  CopyrightColumn,
  CopyrightRule,
  CopyrightRuleValue,
  Language,
} from "@/types/database";

// 모델 상세 하단의 "이용 규약" 공통 블록 (전체 폭, 항상 펼침).
// 기존 /notice 페이지의 "공지사항" 번호 목록과 "저작권 범위" 표를 같은 데이터, 같은 클래스
// (notice-card / notice-rich / notice-table*) 로 보여준다. 모바일 표 처리(min-width + 가로 스크롤 +
// 우측 fade)도 notice-table-wrap 의 기존 미디어 쿼리를 그대로 탄다.
//
// 저작권 표 마크업은 app/notice/page.tsx 의 CopyrightTable 과 같다. 그 함수는 notice 페이지 파일
// 안의 로컬 함수라, 기존 페이지를 수정하지 않기 위해 여기서 같은 마크업을 쓴다.
// 2단계에서 notice 페이지 쪽을 이 컴포넌트(CopyrightTable export) 로 합치면 중복이 사라진다.
export default function ModelTermsSection({
  data,
  locale,
}: {
  data: CommonTermsData;
  locale: Language;
}) {
  const m = getPageMessages(locale);

  return (
    <section className="l2d-section model-terms-section">
      <h2 className="l2d-section-title">{m.model_terms}</h2>

      <div className="model-terms-group">
        <h3 className="model-terms-subtitle">{m.notice_section_notice}</h3>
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
      </div>

      <div className="model-terms-group">
        <h3 className="model-terms-subtitle">{m.notice_section_copyright}</h3>
        <div className="notice-card">
          <CopyrightTable
            rules={data.rules}
            columns={data.columns}
            values={data.values}
            locale={locale}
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
function pickRuleLabel(rule: CopyrightRule, locale: Language): string {
  if (locale === "en") return rule.label_en?.trim() || rule.label;
  if (locale === "jp") return rule.label_jp?.trim() || rule.label;
  return rule.label;
}

export function CopyrightTable({
  rules,
  columns,
  values,
  locale,
}: {
  rules: CopyrightRule[];
  columns: CopyrightColumn[];
  values: CopyrightRuleValue[];
  locale: Language;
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
                return (
                  <td key={c.id}>
                    {allowed ? (
                      <span
                        className="notice-mark notice-mark-o"
                        aria-label={m.notice_cell_yes_aria}
                      >
                        O
                      </span>
                    ) : (
                      <span
                        className="notice-mark notice-mark-x"
                        aria-label={m.notice_cell_no_aria}
                      >
                        X
                      </span>
                    )}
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
