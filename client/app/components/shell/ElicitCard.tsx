"use client";
// The elicitation card (THURAYA-PLAN.md Phase 2): when the model finds a request genuinely
// ambiguous it asks ONE short clarifying question BEFORE opening a star. The question
// arrives as a validated "elicit"-channel frame; the card renders it voice/tap-answerable:
// tap an option, type a free answer — or just SAY it (VoiceLoop routes a voice final here
// while the card is open). The answer rides back as an elicit-response frame and the model
// resumes the same turn.
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useVoice } from "../../../src/perception/react.tsx";
import type { ElicitRequest } from "../../../src/lib/ws.tsx";
import { GlassCard } from "../ui/GlassCard.tsx";
import { Button } from "../ui/Button.tsx";

export function ElicitCard({
  request,
  onAnswer,
}: {
  request: ElicitRequest;
  onAnswer: (requestId: string, answer: string, modality: "text" | "voice" | "tap") => void;
}): React.ReactElement {
  const { t } = useI18n();
  const voice = useVoice();
  const [typed, setTyped] = useState("");

  // A spoken answer while the question is open resolves it (voice-answerable, §5 Phase 2).
  const lastFinalRef = useRef(voice.lastFinal);
  useEffect(() => {
    if (voice.lastFinal && voice.lastFinal !== lastFinalRef.current) {
      lastFinalRef.current = voice.lastFinal;
      onAnswer(request.requestId, voice.lastFinal.trim(), "voice");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice.lastFinal]);

  return (
    <div style={{ position: "absolute", insetInline: 0, top: "22%", display: "flex", justifyContent: "center", zIndex: 55, pointerEvents: "none" }}>
      <GlassCard
        deep
        glow="gold"
        style={{
          pointerEvents: "auto",
          inlineSize: "min(92vw, 460px)",
          padding: "var(--space-5)",
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-4)",
          animation: "th-settle var(--th-settle, 320ms) var(--th-expo) both",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
          <span aria-hidden style={{ color: "var(--th-gold)" }}>✦</span>
          <span style={{ fontFamily: "var(--th-display)", fontSize: "var(--text-body)", fontWeight: "var(--weight-semibold)", color: "var(--th-mist)" }}>
            {request.question}
          </span>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)" }}>
          {request.options.map((opt) => (
            <Button key={opt} variant="secondary" size="m" onClick={() => onAnswer(request.requestId, opt, "tap")}>
              {opt}
            </Button>
          ))}
        </div>

        <input
          data-no-drag
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && typed.trim()) onAnswer(request.requestId, typed.trim(), "text");
          }}
          placeholder={t("chat.placeholder")}
          style={{
            border: "1px solid var(--th-border-strong)",
            borderRadius: "var(--radius-full)",
            outline: "none",
            background: "rgba(255,255,255,.04)",
            color: "var(--text-primary)",
            fontFamily: "var(--th-body)",
            fontSize: "var(--text-body-sm)",
            padding: "var(--space-2) var(--space-4)",
            textAlign: "start",
          }}
        />
      </GlassCard>
    </div>
  );
}
