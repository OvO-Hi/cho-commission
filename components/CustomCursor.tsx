"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import cursorConfig from "@/public/cursors/cursors.json";

// 클라이언트 제작 커스텀 커서 (원본은 윈도우 애니메이션 커서 → PNG 프레임).
//
// - 공개 페이지에만 적용. /admin 이하에서는 아무것도 하지 않는다 (기존 브라우저 커서).
// - 마우스 기기((hover: hover) and (pointer: fine)) 에서만. 터치 기기에서는 아무것도 하지 않는다.
// - html[data-custom-cursor] 와 --cursor-* 변수만 넣는다. 어느 요소가 어떤 커서인지는 globals.css 가 정한다.
// - 프레임은 전부 미리 디코드한 뒤에 애니메이션을 시작해, 전환 중 이미지가 없어 대체 커서가 보이는 일을 막는다.
// - prefers-reduced-motion 이면 첫 프레임 정지. 탭이 안 보이면 타이머 정지.
// - 타이머는 하나. 매 틱마다 프레임이 실제로 바뀐 변수만 한 번에 갱신한다 (변수 변경은 문서 전체 스타일
//   재계산을 부르므로, 시퀀스상 같은 프레임이 이어지는 틱은 건너뛴다).

type CursorSpec = {
  frames: string[];
  sequence: number[];
  frameMs: number;
  hotspot: number[];
  size: number;
};

// 적용할 4종과 각 대체값. 나머지 종류(help, wait, resize 등)는 파일만 두고 쓰지 않는다.
const KINDS = [
  { kind: "default", fallback: "auto" },
  { kind: "pointer", fallback: "pointer" },
  { kind: "text", fallback: "text" },
  { kind: "not-allowed", fallback: "not-allowed" },
] as const;

const CONFIG = cursorConfig as Record<string, CursorSpec>;
const BASE = "/cursors/";
const ATTR = "data-custom-cursor";

const TRACKS = KINDS.map(({ kind, fallback }) => {
  const spec = CONFIG[kind];
  const [x, y] = spec.hotspot;
  return {
    prop: `--cursor-${kind}`,
    spec,
    values: spec.frames.map((f) => `url("${BASE}${f}") ${x} ${y}, ${fallback}`),
  };
});

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
const TICK_MS = TRACKS.map((t) => t.spec.frameMs).reduce(gcd);

// 프레임 Image 객체를 모듈에 붙잡아 둬서 메모리 캐시에서 빠지지 않게 한다.
let preloadPromise: Promise<void> | null = null;
const preloaded: HTMLImageElement[] = [];

function preloadFrames(): Promise<void> {
  if (!preloadPromise) {
    const urls = TRACKS.flatMap((t) => t.spec.frames.map((f) => BASE + f));
    preloadPromise = Promise.all(
      urls.map((src) => {
        const img = new Image();
        img.src = src;
        preloaded.push(img);
        return img.decode().catch(() => undefined);
      }),
    ).then(() => undefined);
  }
  return preloadPromise;
}

export default function CustomCursor() {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin") ?? false;

  useEffect(() => {
    if (isAdmin) return;

    const root = document.documentElement;
    const fineMq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");

    let timer: number | null = null;
    let startedAt = 0;
    let ready = false;
    let disposed = false;
    // 각 변수에 마지막으로 넣은 프레임 인덱스. 같으면 setProperty 를 건너뛴다.
    const current = TRACKS.map(() => -1);

    function setFrames(elapsed: number) {
      TRACKS.forEach((t, i) => {
        const { sequence, frameMs } = t.spec;
        const frame = sequence[Math.floor(elapsed / frameMs) % sequence.length];
        if (frame !== current[i]) {
          current[i] = frame;
          root.style.setProperty(t.prop, t.values[frame]);
        }
      });
    }

    function stopTimer() {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    }

    function startTimer() {
      if (timer !== null || !ready) return;
      if (motionMq.matches || document.visibilityState !== "visible") return;
      startedAt = performance.now();
      timer = window.setInterval(() => {
        setFrames(performance.now() - startedAt);
      }, TICK_MS);
    }

    function enable() {
      root.setAttribute(ATTR, "");
      // 첫 프레임(sequence[0]) 정지 이미지를 먼저 넣는다.
      setFrames(0);
      preloadFrames().then(() => {
        if (disposed) return;
        ready = true;
        if (fineMq.matches) startTimer();
      });
    }

    function disable() {
      stopTimer();
      root.removeAttribute(ATTR);
      TRACKS.forEach((t, i) => {
        root.style.removeProperty(t.prop);
        current[i] = -1;
      });
    }

    function sync() {
      stopTimer();
      if (!fineMq.matches) {
        disable();
        return;
      }
      if (!root.hasAttribute(ATTR)) {
        enable();
        return;
      }
      // reduced motion 으로 바뀌었으면 첫 프레임으로 돌려 둔다.
      if (motionMq.matches) setFrames(0);
      startTimer();
    }

    function onVisibility() {
      if (document.visibilityState === "visible") startTimer();
      else stopTimer();
    }

    sync();
    fineMq.addEventListener("change", sync);
    motionMq.addEventListener("change", sync);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      disposed = true;
      fineMq.removeEventListener("change", sync);
      motionMq.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", onVisibility);
      disable();
    };
  }, [isAdmin]);

  return null;
}
