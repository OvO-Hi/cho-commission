import { ArrowRight } from "lucide-react";

import { PORTFOLIO_URL } from "@/lib/site-links";

// 샘플 페이지(/live2d/sample, /illust/sample) 하단 가운데의 포트폴리오 이동 버튼.
// 상단 메뉴 Portfolio 와 같은 주소(포트폴리오 메인)를 새 탭으로 연다.
// 스타일은 Live2D 페이지의 "샘플 보러가기" 버튼(l2d-sample-btn) 을 그대로 쓴다.
export default function MoreSamplesButton({ label }: { label: string }) {
  return (
    <div className="sample-more">
      <a
        href={PORTFOLIO_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="l2d-sample-btn sample-more-btn"
      >
        {label}
        <ArrowRight size={16} aria-hidden="true" />
      </a>
    </div>
  );
}
