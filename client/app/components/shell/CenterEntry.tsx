"use client";
// The central voice/chat entry (THURAYA-PLAN.md Phase 2, §1.1): the sky STARTS EMPTY with
// only this in the middle — the user speaks or types, and the ASSISTANT opens the stars.
// When stars exist, the same entry docks to the bottom-center so the whole sky stays
// voice/chat-first. The mic is push-to-talk (hold the wake word for ambient mode — armed
// by VoiceLoop); live partials render inside the pill while listening.
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useVoice } from "../../../src/perception/react.tsx";
import { Icon } from "../ui/icons.tsx";

export function CenterEntry({
  centered,
  disabled,
  busy,
  hint,
  onSubmit,
}: {
  /** true → the empty-sky hero position (middle of the sky); false → docked bottom-center. */
  centered: boolean;
  disabled?: boolean;
  busy?: boolean;
  hint?: string;
  onSubmit: (text: string, modality: "text" | "voice") => void;
}): React.ReactElement {
  const { t } = useI18n();
  const voice = useVoice();
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listening = voice.state === "listening";

  // A finished utterance submits the turn as VOICE — same path as typing, tagged voice.
  const lastFinalRef = useRef("");
  useEffect(() => {
    if (voice.lastFinal && voice.lastFinal !== lastFinalRef.current && !disabled) {
      lastFinalRef.current = voice.lastFinal;
      onSubmit(voice.lastFinal.trim(), "voice");
      setText("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice.lastFinal, disabled]);

  const submitTyped = () => {
    const v = text.trim();
    if (!v || disabled) return;
    onSubmit(v, "text");
    setText("");
  };

  return (
    <div
      data-center-entry
      style={{
        position: "absolute",
        insetInline: 0,
        ...(centered ? { top: "50%", transform: "translateY(-50%)" } : { bottom: "var(--space-6)" }),
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "var(--space-3)",
        zIndex: 40,
        pointerEvents: "none",
        transition: "top 480ms var(--th-spring), bottom 480ms var(--th-spring)",
      }}
    >
      {centered && (
        <>
          <span className="th-breathe" aria-hidden style={{ color: "var(--th-text-4)", fontSize: "34px" }}>✧</span>
          <span style={{ fontFamily: "var(--th-display)", fontSize: "var(--text-title)", fontWeight: "var(--weight-semibold)", color: "var(--text-tertiary)" }}>
            {t("empty.sky")}
          </span>
        </>
      )}

      <div
        style={{
          pointerEvents: "auto",
          display: "flex",
          alignItems: "center",
          gap: "var(--space-2)",
          inlineSize: "min(92vw, 560px)",
          padding: "var(--space-2) var(--space-3)",
          borderRadius: "var(--radius-full)",
          background: "var(--th-glass, rgba(13,28,66,.55))",
          backdropFilter: "blur(18px)",
          border: `1px solid ${listening ? "var(--th-border-gold)" : "var(--th-border-strong)"}`,
          boxShadow: listening ? "var(--th-glow-gold-strong, 0 0 44px rgba(212,161,58,.3))" : "var(--shadow-lg)",
          transition: "border-color 240ms, box-shadow 240ms",
        }}
      >
        <input
          ref={inputRef}
          data-no-drag
          value={listening && voice.partial ? voice.partial : text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submitTyped();
          }}
          placeholder={listening ? t("voice.listening") : t("chat.placeholder")}
          disabled={disabled}
          aria-label={t("chat.placeholder")}
          style={{
            flex: 1,
            border: "none",
            outline: "none",
            background: "transparent",
            color: listening ? "var(--gold-300)" : "var(--text-primary)",
            fontFamily: "var(--th-body)",
            fontSize: "var(--text-body)",
            padding: "var(--space-2)",
            textAlign: "start",
            minInlineSize: 0,
          }}
        />

        {/* Mic — push-to-talk. Disabled (with the degraded hint) when Web Speech is absent. */}
        <button
          suppressHydrationWarning
          type="button"
          data-no-drag
          onClick={() => (listening ? voice.disarm() : voice.pushToTalk())}
          disabled={disabled || !voice.capabilities.stt}
          title={voice.capabilities.stt ? t("chat.voiceHint") : t("voice.unsupported")}
          aria-label={t("voice.title")}
          aria-pressed={listening}
          style={{
            inlineSize: "44px",
            blockSize: "44px",
            borderRadius: "var(--radius-full)",
            border: `1px solid ${listening ? "var(--th-border-gold)" : "var(--th-border-strong)"}`,
            background: listening ? "var(--th-gold-wash-2, rgba(212,161,58,.16))" : "rgba(255,255,255,.05)",
            color: listening ? "var(--gold-300)" : "var(--th-mist)",
            display: "grid",
            placeItems: "center",
            cursor: voice.capabilities.stt && !disabled ? "pointer" : "not-allowed",
            opacity: voice.capabilities.stt ? 1 : 0.45,
            animation: listening ? "th-breathe 1.4s ease-in-out infinite alternate" : "none",
          }}
        >
          <Icon name="mic" size={18} />
        </button>

        <button
          type="button"
          data-no-drag
          onClick={submitTyped}
          disabled={disabled || busy || !text.trim()}
          title={t("chat.send")}
          aria-label={t("chat.send")}
          style={{
            inlineSize: "44px",
            blockSize: "44px",
            borderRadius: "var(--radius-full)",
            border: "1px solid var(--th-border-gold)",
            background: "var(--th-gold-wash-2, rgba(212,161,58,.16))",
            color: "var(--gold-300)",
            display: "grid",
            placeItems: "center",
            cursor: disabled || busy || !text.trim() ? "default" : "pointer",
            opacity: disabled || busy || !text.trim() ? 0.5 : 1,
          }}
        >
          {busy ? <span className="th-breathe">✦</span> : <span aria-hidden style={{ fontSize: "16px" }}>✦</span>}
        </button>
      </div>

      {hint && <span style={{ pointerEvents: "auto", fontSize: "var(--text-caption)", color: "var(--text-tertiary)", maxInlineSize: "48ch", textAlign: "center" }}>{hint}</span>}
      {centered && !hint && (
        <span style={{ fontSize: "var(--text-caption)", color: "var(--text-tertiary)" }}>{t("chat.voiceHint")}</span>
      )}
    </div>
  );
}
