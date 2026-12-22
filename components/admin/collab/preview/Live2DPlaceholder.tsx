// 협업 작가 미리보기에서 Live2D 페이지 안의 위치감을 주는 흐린 자리 표시.
//   - "above": 상단 줄 + 작업 타입 안내(2열 카드). 협업 작가 코너 바로 위에 오는 섹션.
//   - "below": 신청서. 가격표 바로 아래에 오는 섹션.
// 공개 페이지와 같은 레이아웃 클래스(l2d-topbar, l2d-section, l2d-grid-2, l2d-card) 라 폭과 간격이 같다.
// 내용은 회색 막대뿐이고 화면 낭독기에는 숨긴다. 스타일은 preview-edit.css 의 mpe-ghost*.

export default function Live2DPlaceholder({ part }: { part: "above" | "below" }) {
  if (part === "above") {
    return (
      <>
        <div className="l2d-topbar mpe-ghost" aria-hidden="true">
          <span className="mpe-ghost-bar" style={{ width: 96 }} />
          <span className="mpe-ghost-bar" style={{ width: 40 }} />
        </div>
        <section className="l2d-section mpe-ghost" aria-hidden="true">
          <span className="mpe-ghost-bar mpe-ghost-heading" />
          <div className="l2d-grid-2">
            {[0, 1].map((i) => (
              <div key={i} className="l2d-card mpe-ghost-card">
                <span className="mpe-ghost-bar mpe-ghost-title" />
                <span className="mpe-ghost-bar" style={{ width: "85%" }} />
                <span className="mpe-ghost-bar" style={{ width: "70%" }} />
                <span className="mpe-ghost-bar" style={{ width: "78%" }} />
              </div>
            ))}
          </div>
          <span className="mpe-ghost-caption">작업 과정과 작업 타입 안내 자리 (예시)</span>
        </section>
      </>
    );
  }
  return (
    <section className="l2d-section mpe-ghost" aria-hidden="true">
      <span className="mpe-ghost-bar mpe-ghost-heading" />
      <div className="l2d-card mpe-ghost-card">
        <span className="mpe-ghost-bar" style={{ width: "30%" }} />
        <span className="mpe-ghost-field" />
        <span className="mpe-ghost-bar" style={{ width: "26%" }} />
        <span className="mpe-ghost-field" />
        <span className="mpe-ghost-btn" />
      </div>
      <span className="mpe-ghost-caption">신청서 자리 (예시)</span>
    </section>
  );
}
