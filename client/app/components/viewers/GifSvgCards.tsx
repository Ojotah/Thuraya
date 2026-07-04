"use client";
// GIF + SVG mini-cards (viewers.md §4.15). Two small frames, no ViewerFrame chrome (the
// mockup uses a leaner recipe for these: no title bar, full-bleed poster / checkerboard).
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";

export function GifCard({ poster }: { poster: string }): React.ReactElement {
  const { t } = useI18n();
  const [playing, setPlaying] = useState(true);
  return (
    <div
      className="th-enter-streak"
      style={{
        borderRadius: "var(--radius-lg)",
        background: "var(--th-glass)",
        backdropFilter: "blur(var(--glass-blur))",
        WebkitBackdropFilter: "blur(var(--glass-blur))",
        border: "1px solid var(--th-glass-border)",
        overflow: "hidden",
        position: "relative",
        flex: 1,
        minHeight: "84px",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={poster} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.75 }} />
      <span
        style={{
          position: "absolute",
          top: "10px",
          insetInlineStart: "12px",
          fontFamily: "var(--th-mono)",
          fontSize: "9px",
          letterSpacing: ".16em",
          padding: "3px 9px",
          borderRadius: "999px",
          background: "var(--th-scrim-4)",
          border: "1px solid var(--th-border-gold)",
          color: "var(--gold-300)",
        }}
      >
        {t("viewers.gifAnimating")}
      </span>
      <button
        type="button"
        onClick={() => setPlaying((p) => !p)}
        aria-label={playing ? t("viewers.pause") : t("viewers.play")}
        style={{
          position: "absolute",
          bottom: "10px",
          insetInlineEnd: "12px",
          width: "26px",
          height: "26px",
          borderRadius: "999px",
          background: "var(--th-scrim-4)",
          border: "1px solid var(--th-glass-border)",
          color: "var(--th-gold-hi)",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "10px",
          cursor: "pointer",
        }}
      >
        {playing ? "⏸" : "▶"}
      </button>
    </div>
  );
}

export function SvgCard(): React.ReactElement {
  const { t } = useI18n();
  return (
    <div
      className="th-enter-streak"
      style={{
        borderRadius: "var(--radius-lg)",
        background:
          "repeating-conic-gradient(rgba(255,255,255,.04) 0% 25%, transparent 0% 50%) 0 0 / 16px 16px, var(--th-glass)",
        border: "1px solid var(--th-glass-border)",
        overflow: "hidden",
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "84px",
        flex: 1,
      }}
    >
      <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "30px", textShadow: "0 0 18px rgba(212,161,58,.8)" }}>
        ✦
      </span>
      <span
        style={{
          position: "absolute",
          top: "10px",
          insetInlineStart: "12px",
          fontFamily: "var(--th-mono)",
          fontSize: "9px",
          letterSpacing: ".16em",
          padding: "3px 9px",
          borderRadius: "999px",
          background: "var(--th-scrim-4)",
          border: "1px solid var(--th-border)",
          color: "var(--th-text-3)",
        }}
      >
        {t("viewers.svgVector")}
      </span>
    </div>
  );
}
