"use client";
// Camera / AR view with detection overlays (S-79, D2). Live getUserMedia video + detection
// boxes drawn from fusion-bus vision.capture events when the camera engine (P8/P10 camera.ts)
// is permitted; falls back to the original DESIGN-ONLY poster + static boxes otherwise.
// A star-frame stage over a poster (or live video) with absolutely-positioned detection
// rectangles + labels, a document-scan sweep, and translated-text chips. Model returns
// coords+labels; client draws.
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { GlassCard } from "../ui/GlassCard.tsx";
import { useCamera } from "../../../src/perception/react.tsx";

interface Box { x: number; y: number; w: number; h: number; label: string; tone: "gold" | "mist" }

const BOXES: Box[] = [
  { x: 12, y: 18, w: 34, h: 40, label: "person 0.98", tone: "gold" },
  { x: 58, y: 30, w: 28, h: 24, label: "laptop 0.91", tone: "mist" },
  { x: 40, y: 62, w: 22, h: 20, label: "cup 0.86", tone: "mist" },
];

export function CameraArView(): React.ReactElement {
  const { t } = useI18n();
  const camera = useCamera();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  const live = camera.capabilities.getUserMedia && camera.state === "live";
  const liveBoxes: Box[] = camera.detections.map((d) => ({ x: d.x, y: d.y, w: d.w, h: d.h, label: d.confidence ? `${d.label} ${d.confidence.toFixed(2)}` : d.label, tone: "gold" as const }));
  const boxes = live && liveBoxes.length > 0 ? liveBoxes : BOXES;

  useEffect(() => {
    return () => camera.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startCamera = async () => {
    if (!videoRef.current || !camera.capabilities.getUserMedia) return;
    camera.attach(videoRef.current);
    await camera.start();
    setStarted(true);
  };

  return (
    <GlassCard style={{ padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-3)", maxInlineSize: "520px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span className="th-overline">{t("camera.title")}</span>
        {camera.capabilities.getUserMedia ? (
          <button
            onClick={live ? camera.stop : startCamera}
            className="th-overline"
            style={{ color: live ? "var(--th-tier3)" : "var(--th-gold-mid)", background: "none", border: "none", cursor: "pointer", padding: 0 }}
          >
            {live ? "● REC" : t("camera.title")}
          </button>
        ) : (
          <span className="th-overline" style={{ color: "var(--th-gold-mid)" }}>{t("designOnly")}</span>
        )}
      </div>
      <p style={{ margin: 0, fontSize: "var(--text-body-sm)", color: "var(--th-text-3)" }}>{t("camera.subtitle")}</p>
      <div style={{ position: "relative", borderRadius: "var(--radius-md)", overflow: "hidden", aspectRatio: "16 / 10", background: "var(--th-night-2)" }}>
        {/* video element is always mounted (attach() needs the ref before start()); hidden until live */}
        <video
          ref={videoRef}
          muted
          playsInline
          style={{ inlineSize: "100%", blockSize: "100%", objectFit: "cover", display: live ? "block" : "none" }}
        />
        {!live && (
          <img src="/assets/poster-teal-arena.png" alt="" style={{ inlineSize: "100%", blockSize: "100%", objectFit: "cover", opacity: 0.85 }} />
        )}
        {/* detection rectangles — physical coords (camera artwork does not flip) */}
        {boxes.map((b, i) => (
          <div key={i} style={{ position: "absolute", left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%`, border: `1px solid ${b.tone === "gold" ? "var(--th-gold)" : "var(--th-mist)"}`, borderRadius: "var(--radius-xs)", boxShadow: b.tone === "gold" ? "var(--th-glow-gold)" : "none" }}>
            <span style={{ position: "absolute", insetBlockStart: "-18px", insetInlineStart: 0, fontFamily: "var(--th-mono)", fontSize: "10px", padding: "1px 4px", borderRadius: "var(--radius-xs)", background: "var(--th-scrim-4)", color: b.tone === "gold" ? "var(--th-gold-hi)" : "var(--th-mist)" }}>{b.label}</span>
          </div>
        ))}
        {/* document-scan gold sweep */}
        <div className="th-scan-sweep" style={{ position: "absolute", insetInline: 0, blockSize: "3px", background: "linear-gradient(90deg, transparent, var(--th-gold), transparent)", top: "50%" }} />
        {/* translated-text chip */}
        <span style={{ position: "absolute", insetBlockEnd: "8px", insetInlineStart: "8px", fontSize: "var(--text-caption)", padding: "2px 8px", borderRadius: "var(--radius-full)", background: "var(--th-scrim-4)", color: "var(--th-info-hi)", border: "1px solid var(--th-info-border)" }}>
          {t("camera.translated")}: “welcome” → «أهلاً»
        </span>
      </div>
      {!camera.capabilities.getUserMedia && (
        <p style={{ margin: 0, fontSize: "var(--text-caption)", color: "var(--th-text-4)" }}>{t("camera.subtitle")}</p>
      )}
      {camera.error && started && (
        <p style={{ margin: 0, fontSize: "var(--text-caption)", color: "var(--th-tier3-text)" }}>{camera.error}</p>
      )}
      <style>{`.th-scan-sweep{animation:th-scan 2.6s var(--th-expo) infinite}@keyframes th-scan{0%{top:8%}100%{top:88%}}`}</style>
    </GlassCard>
  );
}
