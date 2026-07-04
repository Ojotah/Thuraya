"use client";
// Voice waveform + live captions + listening indicator (S-78, D3). Live when SpeechRecognition/
// speechSynthesis are available (P7 voice.ts); falls back to the original DESIGN-ONLY static
// waveform + sample caption otherwise. Derived from the audio-player waveform + listening
// Pleiades + subtitle chip.
import { useEffect, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { GlassCard } from "../ui/GlassCard.tsx";
import { Pleiades } from "../../../src/lib/sky/react.tsx";
import { Icon } from "../ui/icons.tsx";
import { useVoice } from "../../../src/perception/react.tsx";

const BARS = 40;

export function VoiceSurface({ state }: { state?: "listening" | "speaking" }): React.ReactElement {
  const { t } = useI18n();
  const voice = useVoice();
  const live = voice.capabilities.stt || voice.capabilities.tts;
  const [armed, setArmed] = useState(false);

  // Static prop wins when explicitly passed (design-preview usage / gallery); otherwise reflect
  // the live engine's state when it's actually running.
  const effectiveState: "listening" | "speaking" =
    state ?? (voice.state === "speaking" ? "speaking" : "listening");
  const caption = voice.lastFinal || voice.partial || t("voice.captionSample");
  const playedRatio = voice.partial && !voice.lastFinal ? 0.35 : 0.55;

  useEffect(() => {
    return () => {
      if (armed) voice.disarm();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [armed]);

  const toggleArm = () => {
    if (armed) {
      voice.disarm();
      setArmed(false);
    } else {
      voice.arm();
      setArmed(true);
    }
  };

  return (
    <GlassCard style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-4)", maxInlineSize: "480px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span className="th-overline">{t("voice.title")}</span>
        {live ? (
          <button
            onClick={toggleArm}
            className="th-overline"
            style={{ color: armed ? "var(--th-tier3)" : "var(--th-gold-mid)", background: "none", border: "none", cursor: "pointer", padding: 0 }}
          >
            {armed ? t("voice.micLive") : t("voice.title")}
          </button>
        ) : (
          <span className="th-overline" style={{ color: "var(--th-gold-mid)" }}>{t("designOnly")}</span>
        )}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-4)" }}>
        <span style={{ inlineSize: "64px", blockSize: "64px", flexShrink: 0 }}>
          <Pleiades state={effectiveState === "listening" ? "listening" : "speaking"} scale={1} />
        </span>
        {/* constellation-styled waveform (LTR island; artwork axis) */}
        <div dir="ltr" style={{ flex: 1, display: "flex", alignItems: "center", gap: "2px", blockSize: "48px" }}>
          {Array.from({ length: BARS }).map((_, i) => {
            const played = i < BARS * playedRatio;
            const h = 8 + Math.abs(Math.sin(i * 0.5)) * 34;
            return <span key={i} style={{ flex: 1, blockSize: `${h}px`, borderRadius: "var(--radius-full)", background: played ? "var(--th-gold)" : "var(--th-wave-unplayed)" }} />;
          })}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-md)", background: "var(--th-glass-chip)", border: "1px solid var(--th-border)" }}>
        <span aria-hidden className="th-breathe" style={{ inlineSize: "8px", blockSize: "8px", borderRadius: "var(--radius-full)", background: "var(--th-tier3)" }} />
        <span style={{ fontSize: "var(--text-body-sm)", color: "var(--th-mist)" }}>
          {effectiveState === "listening" ? t("voice.listening") : t("voice.speaking")}
        </span>
        <Icon name="mic" size={16} style={{ marginInlineStart: "auto", color: "var(--th-gold)" }} />
      </div>
      <p style={{ margin: 0, fontSize: "var(--text-body)", color: "var(--th-star)", lineHeight: "1.7" }}>
        {caption}
      </p>
      {!live && (
        <p style={{ margin: 0, fontSize: "var(--text-caption)", color: "var(--th-text-4)" }}>{t("voice.subtitle")}</p>
      )}
      {voice.error && (
        <p style={{ margin: 0, fontSize: "var(--text-caption)", color: "var(--th-tier3-text)" }}>{voice.error}</p>
      )}
    </GlassCard>
  );
}
