"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

// 공개 페이지 컴포넌트를 iframe 문서 안에 그려 보여주는 미리보기 틀.
// 같은 클라이언트의 포트폴리오 사이트 어드민 설정 미리보기(components/admin/SettingsPreview.tsx) 와 같은 방식:
//   - 공개 컴포넌트를 iframe 문서에 portal 로 그린다. 사이트 CSS 의 @media 는 viewport 기준이라
//     iframe 폭이 곧 미리보기 화면 폭이 된다 (1280px 프레임 = PC 레이아웃, 390px 프레임 = 모바일 레이아웃).
//   - 부모 문서의 스타일시트(<link>, <style>) 와 html/body 클래스(폰트 변수) 를 iframe 문서에 복제한다.
//   - React 트리는 그대로라 입력값이 바뀌면 바로 반영된다.
//   - 내용은 inert: 링크와 버튼이 동작하지 않는다 (미리보기라 이동, 모달 열림 없음).
//     interactive 를 켜면 inert 를 풀어 미리보기 안에서 누를 수 있다 (모델 미리보기의 바로 수정).
//     이때 눌리면 안 되는 링크와 버튼은 그리는 쪽에서 막는다.
//   - iframe 은 scrolling="no" 에 내용 높이만큼 키우고, 스크롤과 자르기는 바깥 래퍼가 맡는다.

/** 공개 사이트 PC 기준 폭. PC 미리보기는 이 폭으로 그린 뒤 패널 폭에 맞춰 축소 */
export const DESKTOP_WIDTH = 1280;
/** PC 미리보기의 최소 문서 높이 */
const DESKTOP_MIN_HEIGHT = 800;
/** 모바일 미리보기 폰 화면 크기 (축소 없이 실제 px) */
export const PHONE_WIDTH = 390;
const PHONE_HEIGHT = 720;
/** 폰 테두리 두께 (globals.css .admin-preview-phone 의 border 와 같게) */
const PHONE_BEZEL = 10;

function previewSrcDoc(width: number) {
  return (
    `<!doctype html><html><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=${width}, initial-scale=1">` +
    `<style>html{-webkit-text-size-adjust:100%;text-size-adjust:100%}` +
    `html,body{width:${width}px;max-width:${width}px;margin:0;overflow-x:hidden}` +
    // 공개 페이지 셸의 min-height:100vh 는 iframe 높이(=내용 높이) 를 따라 커지며 서로 키우므로 미리보기에서는 끈다.
    `.l2d-shell{min-height:0!important}</style>` +
    `</head><body></body></html>`
  );
}

/** 부모 문서의 스타일시트와 html/body 클래스를 iframe 문서에 복제. 로드가 끝나면 resolve */
function syncStyles(doc: Document): Promise<void> {
  doc.head.querySelectorAll("[data-preview-style]").forEach((n) => n.remove());
  doc.documentElement.className = document.documentElement.className;
  doc.documentElement.lang = document.documentElement.lang;
  doc.body.className = document.body.className;
  const pending: Promise<void>[] = [];
  document.head
    .querySelectorAll('link[rel="stylesheet"], style')
    .forEach((node) => {
      const clone = node.cloneNode(true) as HTMLElement;
      clone.setAttribute("data-preview-style", "");
      if (clone instanceof HTMLLinkElement) {
        pending.push(
          new Promise((resolve) => {
            clone.addEventListener("load", () => resolve(), { once: true });
            clone.addEventListener("error", () => resolve(), { once: true });
          }),
        );
      }
      doc.head.appendChild(clone);
    });
  return Promise.all(pending).then(() => undefined);
}

function PreviewDocument({
  title,
  width,
  height,
  interactive,
  onContentHeight,
  children,
}: {
  title: string;
  width: number;
  height: number;
  interactive: boolean;
  onContentHeight: (h: number) => void;
  children: ReactNode;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [mount, setMount] = useState<HTMLElement | null>(null);
  const [ready, setReady] = useState(false);
  // srcDoc 은 처음 값으로 고정 (바뀌면 문서가 새로 로드되어 portal 마운트 지점이 사라짐)
  const [srcDoc] = useState(() => previewSrcDoc(width));
  const heightCb = useRef(onContentHeight);
  heightCb.current = onContentHeight;

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    let cancelled = false;
    let observer: MutationObserver | null = null;

    const setup = () => {
      const doc = iframe.contentDocument;
      if (!doc || cancelled) return;
      let root = doc.getElementById("preview-root");
      if (!root) {
        root = doc.createElement("div");
        root.id = "preview-root";
        root.setAttribute("inert", "");
        doc.body.appendChild(root);
      }
      syncStyles(doc).then(() => {
        if (!cancelled) setReady(true);
      });
      setMount(root);
      // dev 의 HMR 등으로 부모 스타일이 바뀌면 다시 복제
      observer = new MutationObserver((records) => {
        const styleChanged = records.some((r) =>
          [...Array.from(r.addedNodes), ...Array.from(r.removedNodes)].some(
            (n) =>
              n instanceof HTMLStyleElement ||
              (n instanceof HTMLLinkElement && n.rel === "stylesheet"),
          ),
        );
        if (styleChanged) void syncStyles(doc);
      });
      observer.observe(document.head, { childList: true });
    };

    // 처음 붙은 iframe 은 잠깐 빈 문서(about:blank) 를 갖고 있다가 srcDoc 문서로 바뀐다. 빈 문서에 마운트하면
    // 바뀔 때 함께 사라지므로, srcDoc 문서가 다 불러와진 뒤에만 준비한다.
    const doc = iframe.contentDocument;
    if (doc?.URL === "about:srcdoc" && doc.readyState === "complete" && doc.body) {
      setup();
    } else {
      iframe.addEventListener("load", setup, { once: true });
    }
    return () => {
      cancelled = true;
      iframe.removeEventListener("load", setup);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!mount) return;
    if (interactive) mount.removeAttribute("inert");
    else mount.setAttribute("inert", "");
  }, [mount, interactive]);

  // 내용 높이 보고 (iframe 문서의 ResizeObserver)
  useEffect(() => {
    if (!mount) return;
    const Observer = mount.ownerDocument.defaultView?.ResizeObserver ?? ResizeObserver;
    const report = () => heightCb.current(mount.offsetHeight);
    report();
    const observer = new Observer(report);
    observer.observe(mount);
    return () => observer.disconnect();
  }, [mount]);

  // portal 은 iframe 의 자식이 아니라 형제로 둔다.
  return (
    <>
      <iframe
        ref={iframeRef}
        title={title}
        srcDoc={srcDoc}
        tabIndex={interactive ? undefined : -1}
        scrolling="no"
        width={width}
        height={height}
        className="admin-preview-iframe"
        style={{ width, height, visibility: ready ? undefined : "hidden" }}
      />
      {mount && createPortal(children, mount)}
    </>
  );
}

/** PC 미리보기: 1280px 문서를 패널 폭에 맞춰 축소. 세로 스크롤은 바깥(미리보기 화면) 이 맡는다 */
export function DesktopFrame({
  title,
  interactive = false,
  children,
}: {
  title: string;
  interactive?: boolean;
  children: ReactNode;
}) {
  const outerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number | null>(null);
  const [contentHeight, setContentHeight] = useState(0);
  const docHeight = Math.max(DESKTOP_MIN_HEIGHT, contentHeight);

  useEffect(() => {
    const outer = outerRef.current;
    if (!outer) return;
    const measure = () => setScale(Math.min(1, outer.clientWidth / DESKTOP_WIDTH));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={outerRef}
      className="admin-preview-frame"
      style={{ height: scale ? docHeight * scale : undefined }}
    >
      <div
        className="admin-preview-canvas"
        style={{
          width: DESKTOP_WIDTH,
          height: docHeight,
          transform: scale ? `scale(${scale})` : undefined,
        }}
      >
        <PreviewDocument
          title={title}
          width={DESKTOP_WIDTH}
          height={docHeight}
          interactive={interactive}
          onContentHeight={setContentHeight}
        >
          {children}
        </PreviewDocument>
      </div>
    </div>
  );
}

/** 모바일 미리보기: 390px 폰 화면을 실제 크기로, 안은 세로 스크롤. 패널이 폰보다 좁으면 맞춰 축소 */
export function PhoneFrame({
  title,
  interactive = false,
  children,
}: {
  title: string;
  interactive?: boolean;
  children: ReactNode;
}) {
  const outerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [contentHeight, setContentHeight] = useState(0);
  const total = {
    width: PHONE_WIDTH + PHONE_BEZEL * 2,
    height: PHONE_HEIGHT + PHONE_BEZEL * 2,
  };

  useEffect(() => {
    const outer = outerRef.current;
    if (!outer) return;
    const measure = () => setScale(Math.min(1, outer.clientWidth / total.width));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    return () => observer.disconnect();
  }, [total.width]);

  return (
    <div
      ref={outerRef}
      className="admin-preview-phone-wrap"
      style={{ height: total.height * scale }}
    >
      <div
        className="admin-preview-phone"
        style={{
          width: total.width,
          transform: scale < 1 ? `scale(${scale})` : undefined,
        }}
      >
        <div
          className="admin-preview-scroll"
          style={{ width: PHONE_WIDTH, height: PHONE_HEIGHT }}
          tabIndex={0}
          aria-label={`${title} (스크롤)`}
        >
          <PreviewDocument
            title={title}
            width={PHONE_WIDTH}
            height={Math.max(PHONE_HEIGHT, contentHeight)}
            interactive={interactive}
            onContentHeight={setContentHeight}
          >
            {children}
          </PreviewDocument>
        </div>
      </div>
    </div>
  );
}
