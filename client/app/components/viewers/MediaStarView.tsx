"use client";
// Phase 4 — the payload-driven media/viewer star (§5 Phase 4: "Viewers show real content").
// The model opens a `media` star with a payload describing a real local file (or a remote URL);
// this component classifies it (contentTypeMap) and renders the REAL bytes: images/video/audio/
// pdf stream from the daemon's /file endpoint via fileUrl(), text/code/markdown/json render their
// real content inline. No sample data — an unknown/absent payload shows an honest empty state.
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { ViewerFrame } from "./ViewerFrame.tsx";
import { resolveViewer } from "./contentTypeMap.ts";
import MarkdownLite from "../thinking/MarkdownLite.tsx";

export interface MediaPayload {
  /** Absolute local path served by the daemon's /file endpoint. */
  path?: string;
  /** Remote URL (used directly, e.g. an image on the web). */
  url?: string;
  /** MIME type from the daemon's read_file classification (preferred). */
  contentType?: string;
  title?: string;
  sizeBytes?: number;
  /** Inline text/code/markdown/json content the daemon already returned. */
  content?: string;
}

function humanSize(bytes: number, num: (n: number, mono?: boolean) => string): string {
  if (bytes < 1024) return `${num(bytes, true)} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = bytes / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${num(Math.round(v * 10) / 10, true)} ${units[i]}`;
}

export default function MediaStarView({ payload, onContentSize }: {
  payload?: Record<string, unknown> | null;
  /** Report the previewed content's natural pixel size once loaded, so the owning star can
   *  resize itself to fit it (image width×height, video dimensions). Called at most once per src. */
  onContentSize?: (contentW: number, contentH: number) => void;
}): React.ReactElement {
  const { t, num } = useI18n();
  const { fileUrl } = useWs();
  const p = (payload ?? {}) as MediaPayload;

  // Report a media element's natural size at most once per source (so a later drag isn't undone).
  const sizedForSrc = useRef<string | null>(null);
  const reportSize = (srcKey: string, w: number, h: number) => {
    if (!onContentSize || !(w > 0) || !(h > 0) || sizedForSrc.current === srcKey) return;
    sizedForSrc.current = srcKey;
    onContentSize(w, h);
  };

  // Fill the star and let the frame's own header stay fixed while the body scrolls (base pattern).
  const FILL: React.CSSProperties = { blockSize: "100%", inlineSize: "100%", display: "flex", flexDirection: "column" };
  const SCROLL_BODY: React.CSSProperties = { flex: 1, minBlockSize: 0, overflowY: "auto" };
  const FILL_BODY: React.CSSProperties = { flex: 1, minBlockSize: 0, display: "flex", overflow: "hidden" };

  if (!p.path && !p.url && p.content === undefined) {
    return (
      <ViewerFrame starNameAr="النسر الواقع" monoTag="VEGA · MEDIA" style={FILL} bodyStyle={SCROLL_BODY}>
        <div style={{ padding: "var(--space-6)", textAlign: "center", color: "var(--th-text-4)", fontSize: "13px" }}>
          {t("media.empty")}
        </div>
      </ViewerFrame>
    );
  }

  const filename = p.title ?? (p.path ?? p.url ?? "").split("/").filter(Boolean).pop() ?? "";
  const ct = p.contentType ?? "application/octet-stream";
  const route = resolveViewer(ct, filename);
  const src = p.url ?? (p.path ? fileUrl(p.path) : "");
  const meta = p.sizeBytes ? (
    <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>{humanSize(p.sizeBytes, num)}</span>
  ) : undefined;

  // scroll: true → body scrolls (text/image/etc.); false → body fills without scroll (video/pdf).
  const frame = (starNameAr: string, tag: string, body: React.ReactNode, extraMeta?: React.ReactNode, scroll = true) => (
    <ViewerFrame starNameAr={starNameAr} monoTag={tag} meta={extraMeta ?? meta} style={FILL} bodyStyle={scroll ? SCROLL_BODY : FILL_BODY}>
      {body}
    </ViewerFrame>
  );

  const nameLine = (
    <div dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)", padding: "8px var(--space-4) 0" }}>{filename}</div>
  );

  switch (route.kind) {
    case "image":
    case "gif":
    case "svg":
      return frame("الشعرى", "SIRIUS · IMAGE", (
        <div style={{ display: "flex", justifyContent: "center", background: "var(--th-stage-bg)", padding: "var(--space-3)" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={filename} onLoad={(e) => reportSize(src, e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)} style={{ maxWidth: "100%", height: "auto", borderRadius: "var(--radius-sm)" }} />
        </div>
      ));
    case "video":
      return frame("الجبار", "SAIPH · VIDEO", (
        <video src={src} controls onLoadedMetadata={(e) => reportSize(src, e.currentTarget.videoWidth, e.currentTarget.videoHeight)} style={{ width: "100%", height: "100%", background: "#000", display: "block" }} />
      ), undefined, false);
    case "audio":
      return frame("النسر", "ALTAIR · AUDIO", (
        <div style={{ padding: "var(--space-5)" }}>
          {nameLine}
          <audio src={src} controls style={{ width: "100%", marginTop: "var(--space-3)" }} />
        </div>
      ));
    case "pdf":
      return frame("سهيل", "CANOPUS · PDF", (
        <object data={src} type="application/pdf" style={{ width: "100%", height: "100%", display: "block", border: "none" }}>
          <div style={{ padding: "var(--space-5)", color: "var(--th-text-4)" }}>
            {t("media.pdfFallback")} <a href={src} target="_blank" rel="noreferrer" dir="ltr" style={{ color: "var(--th-gold)" }}>{filename}</a>
          </div>
        </object>
      ), undefined, false);
    case "markdown":
      return frame("جناح الغراب", "GIENAH · MARKDOWN", (
        <div style={{ padding: "14px var(--space-4)", fontSize: "13px", lineHeight: 1.8 }}>
          {p.content !== undefined ? <MarkdownLite text={p.content} /> : <RemoteText src={src} />}
        </div>
      ));
    case "json":
      return frame("الثعبان", "THUBAN · JSON", (
        <pre dir="ltr" style={{ margin: 0, padding: "12px 16px", fontFamily: "var(--th-mono)", fontSize: "11.5px", lineHeight: 1.7, color: "var(--th-code-plain)", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
          {formatJson(p.content)}
        </pre>
      ));
    case "code":
      return frame("رجل الجبار", "RIGEL · CODE", (
        <pre dir="ltr" style={{ margin: 0, padding: "12px 16px", background: "var(--th-code-bg)", fontFamily: "var(--th-mono)", fontSize: "11.5px", lineHeight: 1.8, whiteSpace: "pre", color: "var(--th-code-plain)" }}>
          {p.content ?? ""}
        </pre>
      ), <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }} dir="ltr">{filename}</span>);
    case "text":
      return frame("الفرد", "ALPHARD · TXT", (
        <pre style={{ margin: 0, padding: "14px var(--space-4)", fontSize: "12.5px", lineHeight: 1.7, whiteSpace: "pre-wrap", wordBreak: "break-word", color: "var(--th-text-2)" }}>
          {p.content ?? ""}
        </pre>
      ));
    case "archive":
      return frame("القائد", "ALKAID · ARCHIVE", (
        <div style={{ padding: "var(--space-5)", color: "var(--th-text-3)", fontSize: "13px" }}>
          {nameLine}
          <p style={{ marginTop: "var(--space-3)" }}>{t("media.archive")}</p>
          <a href={src} download style={{ color: "var(--th-gold)", fontSize: "12px" }}>{t("media.download")}</a>
        </div>
      ));
    default:
      return frame("الغول", "ALGOL · BINARY", (
        <div style={{ padding: "var(--space-5)", color: "var(--th-text-3)", fontSize: "13px" }}>
          {nameLine}
          <p style={{ marginTop: "var(--space-3)" }}>{t("media.binary")}</p>
          <a href={src} download style={{ color: "var(--th-gold)", fontSize: "12px" }}>{t("media.download")}</a>
        </div>
      ));
  }
}

function formatJson(content?: string): string {
  if (content === undefined) return "";
  try {
    return JSON.stringify(JSON.parse(content), null, 2);
  } catch {
    return content;
  }
}

/** Fetch remote text (markdown) bytes for display when only a URL was given. */
function RemoteText({ src }: { src: string }): React.ReactElement {
  const [text, setText] = useState<string | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch(src)
      .then((r) => r.text())
      .then((tx) => { if (alive) setText(tx); })
      .catch(() => { if (alive) setErr(true); });
    return () => { alive = false; };
  }, [src]);
  if (err) return <span style={{ color: "var(--th-error-hi)" }}>—</span>;
  if (text === null) return <span style={{ color: "var(--th-text-4)" }}>…</span>;
  return <MarkdownLite text={text} />;
}
