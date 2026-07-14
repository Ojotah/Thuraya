"use client";
// Chat star "الطائر · ALTAIR" (S-40) — the keyboard command line into Thuraya. Renders the
// conversation from useWs().messages (user = gold bubble, inline-end; assistant = glass
// bubble, inline-start), a command input row, a static voice-input pill affordance (no
// engine — voice capture is P7), and the turn lifecycle: empty / active (Loader + per-tool
// activity chips from turnEvents) / error (retry).
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { GlassCard, Button, Icon, Input } from "../ui/index.ts";
import { Loader } from "../presence/Loader.tsx";
import { InlineActivity } from "../presence/InlineActivity.tsx";
import { VisualizationView } from "../widgets/VisualizationView.tsx";
import type { Visualization } from "@thuraya/shared";

/** Pull a short display label + optional file hint out of an opaque ToolResult envelope. */
function summarizeToolResult(tr: unknown): { label: string; file?: string } {
  const r = tr as { content?: { summary?: string; text?: string }; display?: { kind?: string; ref?: string }; ok?: boolean } | undefined;
  const file = r?.display?.kind === "file" ? r.display.ref : undefined;
  const label = r?.content?.summary ?? r?.content?.text ?? (r?.ok === false ? "!" : "✓");
  return { label: typeof label === "string" ? label : String(label ?? ""), file };
}

export default function ChatStar(): React.ReactElement {
  const { t } = useI18n();
  const { messages, sendChat, status, turnActive, turnEvents, turnError, stopChat } = useWs();
  const [text, setText] = useState("");
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  const [turnStartedAt, setTurnStartedAt] = useState<number>(() => Date.now());

  useEffect(() => {
    if (turnActive) setTurnStartedAt(Date.now());
  }, [turnActive]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [messages, turnActive, turnEvents.length, pendingPrompt]);

  const [offlineEcho, setOfflineEcho] = useState<{ role: "user" | "assistant"; text: string }[]>([]);
  const submit = () => {
    const v = text.trim();
    if (!v) return;
    if (turnActive) {
      setPendingPrompt(v);
      setText("");
      return;
    }
    if (status === "open") {
      sendChat(v);
    } else {
      // Honest offline behavior — never fake an AI reply; show the message + how to connect.
      setOfflineEcho((e) => [...e, { role: "user", text: v }, { role: "assistant", text: t("chat.offline") }]);
    }
    setText("");
  };

  const activeTools = turnActive ? turnEvents.filter((e) => e.kind === "tool" && e.ts >= turnStartedAt) : [];
  // Live widgets: any tool result the daemon mapped to a visualization envelope (P6-ENVELOPE-1).
  const vizEvents = turnEvents.filter((e) => e.visualization) as { visualization: Visualization; ts: number }[];

  return (
    <GlassCard
      deep
      glow="gold"
      className="th-enter-settle"
      style={{ display: "flex", flexDirection: "column", inlineSize: "100%", blockSize: "100%", minBlockSize: "420px" }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--space-2)",
          padding: "var(--space-3) var(--space-4)",
          borderBlockEnd: "1px solid var(--th-border)",
        }}
      >
        <span aria-hidden style={{ color: "var(--th-gold)", textShadow: "0 0 10px rgba(212,161,58,.8)", fontSize: "13px" }}>
          &#10022;
        </span>
        <span style={{ fontFamily: "var(--th-display)", fontSize: "var(--text-body-lg)", fontWeight: "var(--weight-semibold)" }}>
          {t("chat.assistant")}
        </span>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: ".14em", color: "var(--text-faint)" }}>
          ALTAIR &middot; CHAT
        </span>
      </header>

      <div
        ref={logRef}
        className="th-scroll"
        style={{ flex: 1, minBlockSize: 0, overflowY: "auto", display: "flex", flexDirection: "column", gap: "var(--space-3)", padding: "var(--space-4)" }}
      >
        {status !== "open" && (
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "var(--space-1) var(--space-3)", borderRadius: "var(--radius-full)", background: "var(--th-glass-chip)", border: "1px solid var(--th-border)", alignSelf: "center", fontSize: "var(--text-caption)", color: "var(--th-text-4)" }}>
            <span aria-hidden style={{ inlineSize: "6px", blockSize: "6px", borderRadius: "50%", background: status === "connecting" ? "var(--th-gold-mid)" : "var(--th-tier3)" }} />
            {status === "connecting" ? t("connecting") : t("disconnected")}
          </div>
        )}
        {messages.length === 0 && offlineEcho.length === 0 && !turnActive && !turnError ? (
          <div style={{ margin: "auto", textAlign: "center", color: "var(--text-faint)", fontSize: "var(--text-body-sm)", maxInlineSize: "260px" }}>
            {t("chat.empty")}
          </div>
        ) : (
          [...messages, ...offlineEcho].map((m, i) => <Bubble key={i} role={m.role} text={m.text} />)
        )}

        {/* Live widgets derived from tool output (zero model markup). */}
        {vizEvents.map((e, i) => (
          <div key={`viz-${i}-${e.ts}`} style={{ inlineSize: "100%" }}>
            <VisualizationView visualization={e.visualization} />
          </div>
        ))}

        {turnActive && (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)", padding: "var(--space-2) 0" }}>
            <Loader startedAt={turnStartedAt} etaSeconds={null} size={48} />
            {activeTools.map((e, i) => {
              const { label, file } = summarizeToolResult(e.toolResult);
              return (
                <InlineActivity
                  key={i}
                  state="acting"
                  text={file ? `${label} · ${file}` : label}
                />
              );
            })}
          </div>
        )}

        {turnError && (
          <div
            role="alert"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--space-3)",
              padding: "var(--space-2) var(--space-3)",
              borderRadius: "var(--radius-md)",
              background: "var(--th-tier3-soft)",
              border: "1px solid var(--th-tier3-border)",
              color: "var(--th-tier3-text)",
              fontSize: "var(--text-body-sm)",
            }}
          >
            <span style={{ flex: 1 }}>
              {turnError?.includes("429") || turnError?.toLowerCase().includes("quota") || turnError?.toLowerCase().includes("too many requests")
                ? t("chat.quotaError") 
                : turnError || t("chat.error")}
            </span>
            <Button variant="secondary" size="s" onClick={() => sendChat(messages.at(-1)?.role === "user" ? messages.at(-1)!.text : "")}>
              {t("chat.retry")}
            </Button>
          </div>
        )}
      </div>

      {pendingPrompt && (
        <div style={{ padding: "var(--space-3) var(--space-4)", background: "var(--th-gold-wash-1)", borderBlockStart: "1px solid var(--th-border-gold)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
          <div style={{ fontSize: "11px", color: "var(--th-gold)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "var(--tracking-overline)" }}>Pending Prompt</div>
          <div style={{ fontSize: "13px", color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{pendingPrompt}</div>
          <div style={{ display: "flex", gap: "var(--space-2)", alignSelf: "flex-end" }}>
            <Button variant="ghost" size="s" onClick={() => setPendingPrompt(null)}>Remove</Button>
            <Button variant="primary" size="s" onClick={() => { stopChat(); sendChat(pendingPrompt); setPendingPrompt(null); }}>Push</Button>
          </div>
        </div>
      )}

      <div style={{ padding: "var(--space-3) var(--space-4)", borderBlockStart: "1px solid var(--th-border)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
        <div style={{ display: "flex", gap: "var(--space-2)" }}>
          <Input
            value={text}
            data-no-drag
            placeholder={t("chat.placeholder")}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
            }}
          />
          {turnActive && !text.trim() ? (
            <Button variant="secondary" size="m" onClick={() => stopChat()}>
              <Icon name="square" size={14} /> Stop
            </Button>
          ) : (
            <Button variant="primary" size="m" disabled={!text.trim() && !turnActive} onClick={submit}>
              {turnActive && text.trim() ? "Queue" : t("chat.send")}
            </Button>
          )}
        </div>

        {/* Voice-input pill affordance — static, no capture engine (P7). */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "var(--space-2)",
            padding: "var(--space-2) var(--space-3)",
            borderRadius: "var(--radius-full)",
            background: "var(--th-well)",
            border: "1px solid var(--th-border)",
          }}
        >
          <span style={{ position: "relative", display: "inline-flex" }}>
            <Icon name="mic" size={14} />
            <span
              aria-hidden
              className="th-breathe"
              style={{
                position: "absolute",
                insetBlockStart: -2,
                insetInlineEnd: -2,
                inlineSize: "7px",
                blockSize: "7px",
                borderRadius: "50%",
                background: "var(--th-gold)",
                boxShadow: "0 0 8px rgba(212,161,58,.9)",
              }}
            />
          </span>
          <span style={{ fontSize: "var(--text-caption)", color: "var(--text-faint)" }}>{t("chat.voiceHint")}</span>
        </div>
      </div>
    </GlassCard>
  );
}

function Bubble({ role, text }: { role: "user" | "assistant"; text: string }): React.ReactElement {
  const isUser = role === "user";
  return (
    <div
      style={{
        alignSelf: isUser ? "flex-end" : "flex-start",
        maxInlineSize: isUser ? "85%" : "90%",
        padding: "var(--space-2) var(--space-3)",
        borderRadius: "var(--radius-md)",
        background: isUser ? "var(--th-gold-wash-3)" : "var(--th-fill-2)",
        border: `1px solid ${isUser ? "var(--th-border-gold)" : "var(--th-border)"}`,
        color: isUser ? "var(--text-primary)" : "var(--text-secondary)",
        fontSize: "var(--text-body-sm)",
        lineHeight: "var(--leading-body)",
        whiteSpace: "pre-wrap",
      }}
    >
      {renderWithFileChips(text)}
    </div>
  );
}

/** Inline mono chips for bare filenames the assistant mentions (e.g. report.pdf). */
function renderWithFileChips(text: string): React.ReactNode {
  const parts = text.split(/([\w.-]+\.[a-zA-Z0-9]{1,5})/g);
  if (parts.length === 1) return text;
  return parts.map((part, i) =>
    /^[\w.-]+\.[a-zA-Z0-9]{1,5}$/.test(part) && part.includes(".") ? (
      <span key={i} style={{ fontFamily: "var(--th-mono)", fontSize: "12px", color: "var(--text-gold)" }}>
        {part}
      </span>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}
