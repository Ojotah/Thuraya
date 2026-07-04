"use client";
// Gesture cursor HUD + feedback (S-80, D4). Live cursor + recognized gesture from the gesture
// engine (P9 gesture.ts) once started (behind a FakeLandmarkSource by default since the real
// MediaPipe model asset isn't vendored — see gesture.ts's createMediaPipeLandmarkSource note);
// falls back to the original DESIGN-ONLY static glow-dot otherwise.
// Gold glow-dot air-cursor + a recognized-gesture toast + a rejected/low-confidence variant.
import { useEffect, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { GlassCard } from "../ui/GlassCard.tsx";
import { ModalityTag } from "../ui/ModalityTag.tsx";
import { Icon } from "../ui/icons.tsx";
import { useGesture } from "../../../src/perception/react.tsx";

export function GestureHud({ state }: { state?: "idle" | "recognized" | "rejected" }): React.ReactElement {
  const { t } = useI18n();
  const gesture = useGesture();
  const [running, setRunning] = useState(false);

  useEffect(() => {
    return () => gesture.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = () => {
    if (running) {
      gesture.stop();
      setRunning(false);
    } else {
      gesture.start(); // no source passed => FakeLandmarkSource; wire a real one via useGesture().start(source)
      setRunning(true);
    }
  };

  const liveState: "idle" | "recognized" | "rejected" = running
    ? gesture.lastGestureConfidence > 0 && gesture.lastGestureConfidence < 0.5
      ? "rejected"
      : gesture.lastGesture !== "none"
        ? "recognized"
        : "idle"
    : "idle";
  const effectiveState = state ?? (running ? liveState : "recognized");
  const tone = effectiveState === "rejected" ? "var(--th-tier1)" : "var(--th-gold)";
  const cursorPct = gesture.cursor ? { left: `${gesture.cursor.x * 100}%`, top: `${gesture.cursor.y * 100}%` } : { left: "60%", top: "45%" };

  return (
    <GlassCard style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-4)", maxInlineSize: "480px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span className="th-overline">{t("gesture.title")}</span>
        <button
          onClick={toggle}
          className="th-overline"
          style={{ color: running ? "var(--th-tier3)" : "var(--th-gold-mid)", background: "none", border: "none", cursor: "pointer", padding: 0 }}
        >
          {running ? "● LIVE (fake source)" : t("designOnly")}
        </button>
      </div>
      {/* stage with an air-cursor glow-dot (physical coords — pointer artwork) */}
      <div style={{ position: "relative", blockSize: "160px", borderRadius: "var(--radius-md)", background: "var(--th-night-2)", border: "1px solid var(--th-border)", overflow: "hidden" }}>
        {gesture.halted && (
          <div style={{ position: "absolute", inset: 0, background: "var(--th-scrim-4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1 }}>
            <span className="th-overline" style={{ color: "var(--th-tier1)" }}>HALT</span>
          </div>
        )}
        <span style={{ position: "absolute", ...cursorPct, inlineSize: "18px", blockSize: "18px", borderRadius: "var(--radius-full)", background: "var(--th-flare-core)", boxShadow: "0 0 12px var(--th-drag-glow), 0 0 28px var(--th-gold-wash-4)", transform: "translate(-50%,-50%)" }} />
        <Icon name="hand" size={40} style={{ position: "absolute", left: "30%", top: "50%", transform: "translate(-50%,-50%)", color: "var(--th-text-4)" }} />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-md)", background: effectiveState === "rejected" ? "var(--th-fill-2)" : "var(--th-gold-wash-2)", border: `1px solid ${effectiveState === "rejected" ? "var(--th-border)" : "var(--th-border-gold)"}` }}>
        <span aria-hidden style={{ inlineSize: "8px", blockSize: "8px", borderRadius: "var(--radius-full)", background: tone }} />
        <span style={{ fontSize: "var(--text-body-sm)", color: effectiveState === "rejected" ? "var(--th-text-3)" : "var(--th-gold-hi)" }}>
          {running && gesture.lastGesture !== "none" ? gesture.lastGesture : effectiveState === "rejected" ? t("gesture.rejected") : t("gesture.recognized")}
        </span>
        <span style={{ marginInlineStart: "auto" }}><ModalityTag modality="gesture" /></span>
      </div>
    </GlassCard>
  );
}
