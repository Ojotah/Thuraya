"use client";
// Thinking star "رأس الجاثي · RASALGETHI" — the sky's running thought stream. APP-OWNED (the
// daemon's orchestrator narrates it, the model never opens or authors it): each turn appends
// { user, reasoning, output }. The user's message shows at the top of its block; while the
// model is thinking the reasoning streams in live; once the answer arrives the reasoning
// collapses and the output is revealed. Subsequent turns append to the SAME star, so the star
// holds the whole conversation-with-reasoning for the sky.
import { useEffect, useRef, useState } from "react";
import type { StarName } from "@thuraya/shared";
import { useI18n } from "../../../src/i18n/index.tsx";
import { GlassCard } from "../ui/GlassCard.tsx";
import MarkdownLite from "./MarkdownLite.tsx";

interface ThinkingTurn {
  user: string;
  reasoning: string;
  output: string;
  thinking: boolean;
}

function toTurns(payload: Record<string, unknown> | null): ThinkingTurn[] {
  const raw = payload?.turns;
  if (!Array.isArray(raw)) return [];
  return raw.map((r) => {
    const o = (r ?? {}) as Record<string, unknown>;
    return {
      user: typeof o.user === "string" ? o.user : "",
      reasoning: typeof o.reasoning === "string" ? o.reasoning : "",
      output: typeof o.output === "string" ? o.output : "",
      thinking: o.thinking === true,
    };
  });
}

export default function ThinkingStar({
  name,
  payload,
}: {
  name: StarName;
  payload: Record<string, unknown> | null;
}): React.ReactElement {
  const { t } = useI18n();
  const turns = toTurns(payload);
  const logRef = useRef<HTMLDivElement | null>(null);

  // Follow the stream: keep the newest content in view as reasoning and answers arrive.
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [payload]);

  return (
    <GlassCard
      deep
      className="th-enter-settle"
      style={{ display: "flex", flexDirection: "column", inlineSize: "100%", blockSize: "100%", minBlockSize: "360px" }}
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
          {name.arabic}
        </span>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: ".14em", color: "var(--text-faint)" }}>
          {name.latin.toUpperCase()} &middot; THINKING
        </span>
      </header>

      <div
        ref={logRef}
        className="th-scroll"
        style={{ flex: 1, minBlockSize: 0, overflowY: "auto", display: "flex", flexDirection: "column", gap: "var(--space-4)", padding: "var(--space-4)" }}
      >
        {turns.length === 0 ? (
          <div style={{ margin: "auto", textAlign: "center", color: "var(--text-faint)", fontSize: "var(--text-body-sm)", maxInlineSize: "240px" }}>
            {t("thinking.empty")}
          </div>
        ) : (
          turns.map((turn, i) => <TurnBlock key={i} turn={turn} />)
        )}
      </div>
    </GlassCard>
  );
}

function TurnBlock({ turn }: { turn: ThinkingTurn }): React.ReactElement {
  const { t } = useI18n();
  const hasReasoning = turn.reasoning.trim().length > 0;
  const hasOutput = turn.output.trim().length > 0;
  // Expanded while the model is still thinking; collapsed once the answer lands.
  const done = !turn.thinking && hasOutput;
  const [open, setOpen] = useState(!done);
  useEffect(() => { setOpen(!done); }, [done]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
      {/* The user's message — top of the block, gold like the chat's own user bubbles. */}
      {turn.user.trim().length > 0 && (
        <div
          style={{
            alignSelf: "flex-end",
            maxInlineSize: "85%",
            padding: "var(--space-2) var(--space-3)",
            borderRadius: "var(--radius-md)",
            background: "var(--th-gold-wash-3)",
            border: "1px solid var(--th-border-gold)",
            color: "var(--text-primary)",
            fontSize: "var(--text-body-sm)",
            lineHeight: "var(--leading-body)",
            whiteSpace: "pre-wrap",
          }}
        >
          {turn.user}
        </div>
      )}

      {/* Reasoning: streaming + expanded while thinking, collapsible once the answer is in. */}
      {(hasReasoning || turn.thinking) && (
        <div
          style={{
            borderRadius: "var(--radius-md)",
            background: "var(--th-well)",
            border: "1px solid var(--th-border)",
            overflow: "hidden",
          }}
        >
          <button
            type="button"
            data-no-drag
            onClick={() => setOpen((v) => !v)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--space-2)",
              inlineSize: "100%",
              padding: "var(--space-2) var(--space-3)",
              background: "transparent",
              border: "none",
              cursor: "pointer",
              color: "var(--text-faint)",
              font: "inherit",
              textAlign: "start",
            }}
          >
            <span
              aria-hidden
              className={turn.thinking ? "th-breathe" : undefined}
              style={{ inlineSize: "6px", blockSize: "6px", borderRadius: "50%", background: turn.thinking ? "var(--th-gold)" : "var(--th-text-4)", boxShadow: turn.thinking ? "0 0 8px rgba(212,161,58,.9)" : "none" }}
            />
            <span style={{ flex: 1, fontSize: "var(--text-caption)", letterSpacing: ".08em", textTransform: "uppercase" }}>
              {turn.thinking ? t("thinking.reasoning") : t("thinking.reasoningDone")}
            </span>
            {hasReasoning && (
              <span aria-hidden style={{ fontSize: "10px", transform: open ? "rotate(90deg)" : "none", transition: "transform .16s ease" }}>
                &#9656;
              </span>
            )}
          </button>
          {open && (hasReasoning || turn.thinking) && (
            <div
              style={{
                padding: "0 var(--space-3) var(--space-3)",
                fontFamily: "var(--th-mono)",
                fontSize: "var(--text-caption)",
                lineHeight: "var(--leading-body)",
                color: "var(--text-secondary)",
                whiteSpace: "pre-wrap",
              }}
            >
              {turn.reasoning}
              {/* Live streaming cursor while the model is still thinking. */}
              {turn.thinking && (
                <span aria-hidden className="th-breathe" style={{ display: "inline-block", inlineSize: "0.5em", blockSize: "1em", marginInlineStart: "2px", verticalAlign: "text-bottom", background: "var(--th-gold)", borderRadius: "1px", boxShadow: "0 0 8px rgba(212,161,58,.9)" }} />
              )}
            </div>
          )}
        </div>
      )}

      {/* The answer — revealed once thinking is done. */}
      {hasOutput && (
        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
          <span style={{ fontSize: "var(--text-caption)", letterSpacing: ".08em", textTransform: "uppercase", color: "var(--text-faint)" }}>
            {t("thinking.answer")}
          </span>
          <div
            className="th-enter-settle"
            style={{
              alignSelf: "flex-start",
              maxInlineSize: "100%",
              padding: "var(--space-2) var(--space-3)",
              borderRadius: "var(--radius-md)",
              background: "var(--th-fill-2)",
              border: "1px solid var(--th-border)",
              color: "var(--text-secondary)",
              fontSize: "var(--text-body-sm)",
              lineHeight: "var(--leading-body)",
            }}
          >
            {/* The model's answer is DATA — rendered as safe markdown-lite (never innerHTML). */}
            <MarkdownLite text={turn.output} />
          </div>
        </div>
      )}
    </div>
  );
}
