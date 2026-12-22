// 미리보기에서 모델 상세의 위치감을 보여주는 흐린 자리 표시 (상단 줄 + 갤러리 | 정보 2열).
// 공개 상세와 같은 레이아웃 클래스(l2d-topbar, model-detail, model-info) 를 써서 폭과 간격이 같다.
// 내용은 회색 막대뿐이고 화면 낭독기에는 숨긴다.

export default function DetailPlaceholder({ caption }: { caption: string }) {
  return (
    <>
      <div className="l2d-topbar mpe-ghost" aria-hidden="true">
        <span className="mpe-ghost-bar" style={{ width: 96 }} />
        <span className="mpe-ghost-bar" style={{ width: 40 }} />
      </div>
      <div className="model-detail mpe-ghost" aria-hidden="true">
        <div className="mpe-ghost-media" />
        <div className="l2d-card model-info">
          <span className="mpe-ghost-pill" />
          <span className="mpe-ghost-bar mpe-ghost-title" />
          <span className="mpe-ghost-bar mpe-ghost-price" />
          <span className="mpe-ghost-bar" style={{ width: "90%" }} />
          <span className="mpe-ghost-bar" style={{ width: "70%" }} />
          <span className="mpe-ghost-bar" style={{ width: "80%" }} />
          <span className="mpe-ghost-btn" />
        </div>
        <span className="mpe-ghost-caption">{caption}</span>
      </div>
    </>
  );
}
