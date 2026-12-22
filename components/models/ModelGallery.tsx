"use client";

import { useEffect, useRef, useState } from "react";

import { formatModelImageAlt, getPageMessages } from "@/lib/i18n/page-messages";
import { extractYouTubeVideoId } from "@/lib/utils/youtube";
import type { Language } from "@/types/database";

// 모델 상세 왼쪽 갤러리. youtube_url 이 있으면 맨 위에 16:9 임베드(lazy),
// 그 아래 이미지를 원본 비율 그대로 세로로 나열한다 (너비 100%, 높이는 이미지 비율대로).
//
// 큰 이미지 + 썸네일 줄 구조를 쓰지 않는 이유: 원본 비율이면 큰 이미지 높이가 이미지마다 달라
// 썸네일을 누를 때마다 아래 내용(모바일에서는 정보 카드)이 크게 출렁인다.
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
  const videoId = youtubeUrl ? extractYouTubeVideoId(youtubeUrl) : null;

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

      {images.map((src, idx) => (
        <GalleryImage
          key={`${src}-${idx}`}
          src={src}
          alt={formatModelImageAlt(locale, name, idx + 1)}
          // 첫 장은 바로, 나머지는 스크롤해 가까워질 때 불러온다.
          eager={idx === 0 && !videoId}
        />
      ))}
    </div>
  );
}

// DB 에 이미지 크기가 없어 비율을 미리 알 수 없다. 불러오기 전에는 자리를 잡아 두는 4:5 칸
// (빈 칸이 0 높이로 겹쳐 lazy 이미지가 한꺼번에 불러와지는 것도 막는다), 불러오면 원본 비율로
// 바꾸고 이미지를 부드럽게 나타나게 한다.
function GalleryImage({
  src,
  alt,
  eager,
}: {
  src: string;
  alt: string;
  eager: boolean;
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);

  // hydration 전에 이미 불러온(캐시) 이미지는 onLoad 가 다시 오지 않아 직접 확인.
  useEffect(() => {
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth > 0) setLoaded(true);
  }, []);

  return (
    <figure className={`model-gallery-item${loaded ? " is-loaded" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        onLoad={() => setLoaded(true)}
        // 깨진 이미지도 자리 칸을 풀어 alt 가 보이게.
        onError={() => setLoaded(true)}
      />
    </figure>
  );
}
