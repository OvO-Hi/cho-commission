"use client";

import { useState } from "react";

import {
  formatModelImageAlt,
  formatModelThumbAria,
  getPageMessages,
} from "@/lib/i18n/page-messages";
import { extractYouTubeVideoId } from "@/lib/utils/youtube";
import type { Language } from "@/types/database";

// 모델 상세 왼쪽 갤러리. youtube_url 이 있으면 맨 위에 16:9 임베드(lazy),
// 그 아래 큰 이미지 + 썸네일 줄. 썸네일을 누르면 큰 이미지가 바뀐다.
export default function ModelGallery({
  name,
  images,
  youtubeUrl,
  locale,
}: {
  name: string;
  images: string[];
  youtubeUrl: string | null;
  locale: Language;
}) {
  const m = getPageMessages(locale);
  const [active, setActive] = useState(0);
  const videoId = youtubeUrl ? extractYouTubeVideoId(youtubeUrl) : null;
  const current = images[active] ?? images[0];

  return (
    <div className="model-gallery" aria-label={m.model_gallery_aria} role="group">
      {videoId && (
        <div className="model-video">
          <iframe
            src={`https://www.youtube.com/embed/${videoId}`}
            title={`${name} ${m.model_video_title}`}
            loading="lazy"
            allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}

      {current && (
        <div className="model-main-image">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={current}
            alt={formatModelImageAlt(locale, name, active + 1)}
          />
        </div>
      )}

      {images.length > 1 && (
        <ul className="model-thumbs">
          {images.map((src, idx) => (
            <li key={src}>
              <button
                type="button"
                className={`model-thumb-btn${idx === active ? " is-active" : ""}`}
                onClick={() => setActive(idx)}
                aria-label={formatModelThumbAria(locale, idx + 1)}
                aria-current={idx === active ? "true" : undefined}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
