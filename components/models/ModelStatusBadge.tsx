import type { SaleModelStatus } from "@/lib/models/types";

// 판매 상태 배지. 목록 카드(썸네일 위) 와 상세 정보 영역에서 같이 쓴다.
export default function ModelStatusBadge({
  status,
  labels,
  className = "",
}: {
  status: SaleModelStatus;
  labels: { on_sale: string; sold_out: string };
  className?: string;
}) {
  return (
    <span
      className={`model-badge model-badge-${status === "on_sale" ? "on-sale" : "sold-out"}${
        className ? ` ${className}` : ""
      }`}
    >
      {labels[status]}
    </span>
  );
}
