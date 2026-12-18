"use client";

import { useId, useState } from "react";

// 이용 규약 목록. 길어질 수 있어 기본은 접힌 상태(일부만 보이고 아래가 흐려짐), 버튼으로 펼친다.
// terms 는 호출부에서 splitLines 로 나눈 항목 배열.
export default function ModelTerms({
  terms,
  labels,
}: {
  terms: string[];
  labels: { title: string; expand: string; collapse: string };
}) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();

  return (
    <section className="model-info-block">
      <h2 className="model-info-title">{labels.title}</h2>
      <div id={bodyId} className={`model-terms${open ? " is-open" : ""}`}>
        <ol className="model-terms-list">
          {terms.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ol>
      </div>
      <button
        type="button"
        className="model-terms-toggle"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? labels.collapse : labels.expand}
      </button>
    </section>
  );
}
