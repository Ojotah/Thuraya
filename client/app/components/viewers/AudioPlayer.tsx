"use client";
// Audio player — «الصدر» SADR · AUDIO (viewers.md §4.4). Real HTML5 <audio> element behind
// the chrome; 36-bar LTR waveform drives the scripted animation from the mockup.
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { ViewerFrame } from "./ViewerFrame.tsx";

export function AudioPlayer({
  src,
  onClose,
}: {
  src?: string;
  onClose?: () => void;
}): React.ReactElement {
  const { num } = useI18n();
  const [playing, setPlaying] = useState(true);
  const [t, setT] = useState(92);
  const [wave, setWave] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setWave((w) => w + 1);
      if (playing) setT((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [playing]);

  const bars = Array.from({ length: 36 }, (_, i) => {
    const h = Math.round(18 + 74 * Math.abs(Math.sin(i * 1.7 + (playing ? wave * 0.8 : 0))));
    const played = i < 36 * 0.45;
    return { h, c: played ? "var(--th-gold)" : "var(--th-wave-unplayed)" };
  });

  const min = Math.floor(t / 60);
  const sec = String(t % 60).padStart(2, "0");

  return (
    <ViewerFrame
      starNameAr="الصدر"
      monoTag="SADR · AUDIO"
      onClose={onClose}
      meta={
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>FLAC · 44.1kHz</span>
      }
      bodyStyle={{ padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}
    >
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio ref={audioRef} src={src} style={{ display: "none" }} />
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? "pause" : "play"}
          style={{
            width: "44px",
            height: "44px",
            borderRadius: "999px",
            border: "none",
            background: "var(--gradient-gold)",
            color: "var(--text-on-gold)",
            fontSize: "16px",
            boxShadow: "var(--th-glow-gold)",
            cursor: "pointer",
            transform: playing ? undefined : "scale(.95)",
          }}
        >
          {playing ? "❚❚" : "▶"}
        </button>
        <div dir="ltr" style={{ flex: 1, display: "flex", alignItems: "flex-end", gap: "2px", height: "44px" }}>
          {bars.map((b, i) => (
            <span
              key={i}
              style={{
                flex: 1,
                borderRadius: "2px",
                height: `${b.h}%`,
                background: b.c,
                transition: "height 400ms var(--th-expo)",
              }}
            />
          ))}
        </div>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "11px", color: "var(--th-text-3)" }}>
          {num(min)}:{num(sec)}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", borderTop: "1px solid var(--th-border)" }}>
        <PlaylistRow title="تأمّل تحت الثريّا" duration="٤:١٢" active />
        <PlaylistRow title="أنغام السديم" duration="٦:٠٣" />
      </div>
    </ViewerFrame>
  );
}

function PlaylistRow({ title, duration, active = false }: { title: string; duration: string; active?: boolean }): React.ReactElement {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "8px 4px",
        paddingInlineStart: "10px",
        borderBottom: "1px solid var(--th-border)",
        background: active ? "var(--th-gold-wash-1)" : undefined,
        borderInlineStart: active ? "2px solid var(--th-gold)" : undefined,
      }}
    >
      <span style={{ fontSize: "12.5px", color: active ? "var(--text-primary)" : "var(--th-text-3)" }}>{title}</span>
      <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: active ? "var(--text-gold)" : "var(--th-text-4)" }}>
        {active ? `▶ ${duration}` : duration}
      </span>
    </div>
  );
}
