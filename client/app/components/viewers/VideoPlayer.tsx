"use client";
// Video player — «قلب العقرب» ANTARES · VIDEO (viewers.md §4.3). Real HTML5 <video>, poster-only
// in P5 (no real media source is wired yet — this renders the chrome against a poster asset and
// drives a scripted progress illusion identical to the mockup's timer).
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { Icon } from "../ui/index.ts";
import { ViewerFrame } from "./ViewerFrame.tsx";

export function VideoPlayer({
  poster,
  subtitle = "«وهنا يكتمل نسج الكوكبة…»",
  onClose,
}: {
  poster: string;
  subtitle?: string;
  onClose?: () => void;
}): React.ReactElement {
  const { num } = useI18n();
  const [playing, setPlaying] = useState(true);
  const [pct, setPct] = useState(42);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setPct((p) => (p >= 76 ? 20 : p + 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [playing]);

  const totalSeconds = 760;
  const curSeconds = Math.floor((pct * 7.6));
  const timeText = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <ViewerFrame
      starNameAr="قلب العقرب"
      monoTag="ANTARES · VIDEO"
      onClose={onClose}
      meta={
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: ".12em", color: "var(--th-text-4)" }}>
          1080p
        </span>
      }
    >
      <div style={{ position: "relative", height: "190px", background: "var(--th-hc-bg)" }}>
        {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
        <video ref={videoRef} poster={poster} style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.8 }} />
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? "pause" : "play"}
          style={{
            position: "absolute",
            inset: 0,
            margin: "auto",
            width: "58px",
            height: "58px",
            borderRadius: "999px",
            border: "1px solid var(--th-glass-border)",
            background: "var(--th-scrim-2)",
            backdropFilter: "blur(10px)",
            color: "var(--th-gold-hi)",
            fontSize: "20px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "var(--th-glow-gold)",
            cursor: "pointer",
          }}
        >
          {playing ? "❚❚" : "▶"}
        </button>
        <div
          style={{
            position: "absolute",
            bottom: "44px",
            insetInlineStart: "12px",
            padding: "4px 10px",
            borderRadius: "8px",
            background: "var(--th-scrim-4)",
            fontSize: "12px",
            color: "var(--text-primary)",
          }}
        >
          {subtitle}
        </div>
        <div
          style={{
            position: "absolute",
            insetInline: 0,
            bottom: 0,
            padding: "8px var(--space-3)",
            background: "linear-gradient(0deg, var(--th-scrim-5), transparent)",
            display: "flex",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-mist)" }}>
            {num(timeText(curSeconds))}
          </span>
          <div style={{ flex: 1, height: "4px", borderRadius: "999px", background: "var(--th-fill-5)", position: "relative" }}>
            <div
              style={{
                position: "absolute",
                insetInlineStart: 0,
                top: 0,
                bottom: 0,
                width: "78%",
                borderRadius: "999px",
                background: "var(--th-fill-4)",
              }}
            />
            <div
              style={{
                position: "absolute",
                insetInlineStart: 0,
                top: 0,
                bottom: 0,
                width: `${pct}%`,
                borderRadius: "999px",
                background: "var(--gradient-gold)",
                boxShadow: "0 0 8px rgba(212,161,58,.7)",
                transition: "width 1s linear",
              }}
            />
            <div
              style={{
                position: "absolute",
                insetInlineStart: `${pct}%`,
                top: "50%",
                transform: "translate(-50%,-50%)",
                width: "10px",
                height: "10px",
                borderRadius: "50%",
                background: "var(--th-gold-hi)",
                boxShadow: "0 0 8px rgba(248,236,203,.9)",
                transition: "inset-inline-start 1s linear",
              }}
            />
          </div>
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>
            {num(Math.floor(totalSeconds / 60))}:{num(String(totalSeconds % 60).padStart(2, "0"))}
          </span>
          <span style={{ display: "inline-flex", gap: "8px", color: "var(--th-mist)" }}>
            <Icon name="captions" size={14} />
            <Icon name="picture-in-picture-2" size={14} />
            <Icon name="maximize" size={14} />
          </span>
        </div>
      </div>
    </ViewerFrame>
  );
}
