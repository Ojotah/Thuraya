"use client";
// HARD CONSTRAINT (§11.8): Thuraya must NEVER use the Claude Code CLI or any external
// CLI agent as its engine/backend. It only (1) writes the prompt, (2) opens/manages the
// session, (3) visualizes the result.
//
// Terminal star النطاق ALNITAK (S-63, terminal-widgets.md §2.2.1). Session tabs (LTR),
// raw⇄enhanced Segmented toggle, stop/clear buttons, blinking gold cursor in RAW mode,
// and an Arabic narration with acting Pleiades + step list + "show result" CTA in
// ENHANCED mode.
//
// Wiring (P14): RAW view streams real session output over the existing WS connection via
// the sendRaw/onFrame escape hatch (src/lib/ws.tsx) — no change to that API. Message
// contract with the daemon (see daemon/src/terminal/session.ts + tools/terminal.ts for the
// implementation the daemon side registers):
//   client -> daemon  {type:"terminal-open", command, cwd?, cols?, rows?}
//   client -> daemon  {type:"terminal-input", sessionId, data}
//   client -> daemon  {type:"terminal-resize", sessionId, cols, rows}
//   client -> daemon  {type:"terminal-close", sessionId}
//   daemon -> client  {type:"terminal-opened", sessionId, scrollback}
//   daemon -> client  {type:"terminal-data", sessionId, kind:"stdout"|"stderr"|"exit"|"error", chunk?, exitCode?, message?}
// ENHANCED mode renders from `steps`/`resultMessage` props, which the caller derives from
// daemon/src/terminal/parse.ts's deterministic mapping (agentOutputToVisualizations et al.)
// applied to accumulated terminal-data chunks — no parsing happens in this component.
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { Pleiades } from "../../../src/lib/sky/react.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { Icon, Segmented } from "../ui/index.ts";

type TermMode = "raw" | "enh";
type TermTab = "session1" | "build";

export interface TerminalStep {
  id: string;
  label: string;
  status: "pending" | "running" | "done" | "error";
  detail?: string | null;
  timing?: string;
}

export interface TerminalStarProps {
  /** Shell command to open when the star mounts / "new tab" is used. Defaults to an
   *  interactive-less placeholder shell so the star is inert until the user/model gives it
   *  a command via terminal_open (§11.8 — Thuraya only opens what's asked for). */
  initialCommand?: string;
  /** Parsed plan/flow steps for the ENHANCED view (from daemon/src/terminal/parse.ts output).
   *  Falls back to the original static sample when omitted, so the design gallery keeps working. */
  steps?: TerminalStep[];
  /** Short human summary shown in the ENHANCED result banner. */
  resultMessage?: string;
  onShowResult?: () => void;
}

export function TerminalStar({ initialCommand, steps, resultMessage, onShowResult }: TerminalStarProps = {}): React.ReactElement {
  const { t } = useI18n();
  const defaultSteps: TerminalStep[] = [
    { id: "s1", label: t("terminal.step1", { path: "data/" }), status: "done", timing: "3.2s" },
    { id: "s2", label: t("terminal.step2", { path: "out/summary.csv" }), status: "done", timing: "0.4s" },
    { id: "s3", label: t("terminal.step3", { path: "sky_engine.py" }), status: "running" },
  ];
  const [mode, setMode] = useState<TermMode>("raw");
  const [tab, setTab] = useState<TermTab>("session1");
  const { sendRaw, onFrame } = useWs();

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [lines, setLines] = useState<string>("");
  const [closed, setClosed] = useState(false);
  const sessionIdRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Subscribe to terminal-data frames for our session (and terminal-opened to learn the id).
  useEffect(() => {
    const off = onFrame((frame) => {
      if (frame.type === "terminal-opened" && frame.sessionId) {
        sessionIdRef.current = frame.sessionId as string;
        setSessionId(frame.sessionId as string);
        if (typeof frame.scrollback === "string") setLines(frame.scrollback);
        return;
      }
      if (frame.type === "terminal-data" && frame.sessionId === sessionIdRef.current) {
        const kind = frame.kind as string;
        if (kind === "stdout" || kind === "stderr") {
          setLines((s) => s + (frame.chunk as string));
        } else if (kind === "exit") {
          setClosed(true);
        } else if (kind === "error") {
          setLines((s) => s + `\n[error] ${frame.message ?? "unknown error"}\n`);
        }
      }
    });
    return off;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-scroll RAW view to bottom as new output arrives.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [lines]);

  const openSession = (command: string) => {
    setLines("");
    setClosed(false);
    sendRaw({ type: "terminal-open", command });
  };

  const handleStop = () => {
    if (sessionIdRef.current) sendRaw({ type: "terminal-close", sessionId: sessionIdRef.current });
  };
  const handleClear = () => setLines("");

  const effectiveSteps = steps ?? defaultSteps;
  const effectiveResult = resultMessage ?? t("terminal.resultMessage");

  return (
    <div
      className="th-enter-streak"
      style={{
        borderRadius: "var(--radius-xl)",
        background: "var(--th-glass)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        border: "1px solid var(--th-glass-border)",
        boxShadow: "var(--shadow-lg)",
        overflow: "hidden",
      }}
    >
      {/* Header bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "var(--space-3) var(--space-4)",
          borderBlockEnd: "1px solid var(--th-border)",
          gap: "var(--space-3)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", minWidth: 0 }}>
          <span style={{ display: "flex", alignItems: "center", gap: "9px" }}>
            <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "14px", textShadow: "0 0 10px rgba(212,161,58,.8)" }}>✦</span>
            <span style={{ fontSize: "14.5px", fontWeight: 600 }}>{t("terminal.starName")}</span>
            <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: ".14em", color: "var(--th-text-4)" }}>
              {t("terminal.starTag")}
            </span>
          </span>

          {/* Session tabs — LTR island */}
          <div dir="ltr" style={{ display: "flex", gap: "3px" }}>
            <TermTabButton active={tab === "session1"} onClick={() => setTab("session1")}>
              {t("terminal.tabSession1")}
            </TermTabButton>
            <TermTabButton active={tab === "build"} onClick={() => setTab("build")}>
              {t("terminal.tabBuild")}
            </TermTabButton>
            <button
              type="button"
              title={t("terminal.newTab")}
              aria-label={t("terminal.newTab")}
              onClick={() => openSession(initialCommand ?? "echo hi; ls")}
              style={{
                fontFamily: "var(--th-mono)",
                fontSize: "10.5px",
                padding: "5px 10px",
                borderRadius: "8px",
                border: "1px dashed var(--th-border)",
                background: "transparent",
                color: "var(--th-text-4)",
                cursor: "pointer",
              }}
            >
              <Icon name="plus" size={11} />
            </button>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexShrink: 0 }}>
          <Segmented
            size="s"
            value={mode}
            onChange={(v) => setMode(v as TermMode)}
            options={[
              { value: "raw", label: t("terminal.modeRaw") },
              { value: "enh", label: t("terminal.modeEnhanced") },
            ]}
          />
          <button
            type="button"
            title={t("terminal.stop")}
            aria-label={t("terminal.stop")}
            onClick={handleStop}
            disabled={!sessionId || closed}
            style={{
              width: "30px",
              height: "30px",
              borderRadius: "9px",
              border: "1px solid var(--th-tier3-border)",
              background: "var(--th-tier3-soft)",
              color: "var(--th-tier3-text)",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: sessionId && !closed ? "pointer" : "default",
              opacity: sessionId && !closed ? 1 : 0.5,
            }}
          >
            <Icon name="square" size={11} />
          </button>
          <button
            type="button"
            title={t("terminal.clear")}
            aria-label={t("terminal.clear")}
            onClick={handleClear}
            style={{
              width: "30px",
              height: "30px",
              borderRadius: "9px",
              border: "1px solid var(--th-border-strong)",
              background: "rgba(255,255,255,.04)",
              color: "var(--th-mist)",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <Icon name="eraser" size={12} />
          </button>
        </div>
      </div>

      {mode === "raw" ? (
        <RawView key="raw" lines={lines} closed={closed} scrollRef={scrollRef} />
      ) : (
        <EnhancedView key="enh" steps={effectiveSteps} resultMessage={effectiveResult} onShowResult={onShowResult} />
      )}
    </div>
  );
}

function TermTabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }): React.ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        cursor: "pointer",
        fontFamily: "var(--th-mono)",
        fontSize: "10.5px",
        padding: "5px 14px",
        borderRadius: "8px",
        border: `1px solid ${active ? "var(--th-border-gold)" : "var(--th-border)"}`,
        background: active ? "var(--th-gold-wash-2)" : "transparent",
        color: active ? "var(--gold-300)" : "var(--th-text-4)",
      }}
    >
      {children}
    </button>
  );
}

function RawView({
  lines,
  closed,
  scrollRef,
}: {
  lines: string;
  closed: boolean;
  scrollRef: React.RefObject<HTMLDivElement | null>;
}): React.ReactElement {
  const hasOutput = lines.length > 0;
  return (
    <div
      ref={scrollRef}
      dir="ltr"
      className="th-scroll"
      style={{
        height: "240px",
        overflowY: "auto",
        background: "var(--th-term-bg)",
        padding: "14px 18px",
        fontFamily: "var(--th-mono)",
        fontSize: "12px",
        lineHeight: 1.95,
        whiteSpace: "pre-wrap",
      }}
    >
      {hasOutput ? (
        <>
          <span style={{ color: "var(--th-code-plain)" }}>{lines}</span>
          {!closed && (
            <span
              aria-hidden
              style={{
                display: "inline-block",
                width: "8px",
                height: "15px",
                background: "var(--th-gold)",
                verticalAlign: "text-bottom",
                animation: "th-breathe .9s steps(2) infinite",
              }}
            />
          )}
        </>
      ) : (
        <span style={{ color: "var(--th-text-4)" }}>No session output yet — open a session to begin.</span>
      )}
    </div>
  );
}

function EnhancedView({
  steps,
  resultMessage,
  onShowResult,
}: {
  steps: TerminalStep[];
  resultMessage: string;
  onShowResult?: () => void;
}): React.ReactElement {
  const { t } = useI18n();
  return (
    <div
      className="th-enter-settle"
      style={{
        height: "240px",
        background: "var(--th-term-bg)",
        padding: "16px 18px",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-3)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
        <span style={{ inlineSize: "26px", blockSize: "22px", flexShrink: 0 }}>
          <Pleiades state="acting" scale={1.3} />
        </span>
        <span style={{ fontSize: "13.5px" }}>{t("terminal.enhancedIntro")}</span>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "6px",
          paddingInlineStart: "12px",
          borderInlineStart: "1px solid rgba(212,161,58,.3)",
          overflowY: "auto",
        }}
      >
        {steps.map((s) => (
          <StepRow key={s.id} done={s.status === "done"} running={s.status === "running"} error={s.status === "error"} text={s.label} timing={s.timing} />
        ))}
      </div>

      <div
        style={{
          marginTop: "auto",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "9px 14px",
          borderRadius: "12px",
          background: "var(--th-gold-wash-1)",
          border: "1px solid var(--th-border-gold)",
          gap: "var(--space-3)",
        }}
      >
        <span style={{ fontSize: "12px", color: "var(--gold-300)" }}>{resultMessage}</span>
        <span style={{ display: "flex", gap: "var(--space-2)", flexShrink: 0 }}>
          <button
            type="button"
            onClick={onShowResult}
            style={{
              fontSize: "11.5px",
              fontWeight: 600,
              padding: "6px 14px",
              borderRadius: "9px",
              border: "none",
              background: "var(--gradient-gold)",
              color: "var(--text-on-gold)",
              cursor: "pointer",
            }}
          >
            {t("terminal.resultShow")}
          </button>
          <button
            type="button"
            style={{
              fontSize: "11.5px",
              padding: "6px 12px",
              borderRadius: "9px",
              border: "1px solid var(--th-border-strong)",
              background: "transparent",
              color: "var(--th-text-3)",
              cursor: "pointer",
            }}
          >
            {t("terminal.resultLater")}
          </button>
        </span>
      </div>
    </div>
  );
}

function StepRow({
  done,
  running,
  error,
  text,
  timing,
}: {
  done?: boolean;
  running?: boolean;
  error?: boolean;
  text: string;
  timing?: string;
}): React.ReactElement {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "9px", fontSize: "12.5px" }}>
      {done && <span aria-hidden style={{ color: "var(--th-success)" }}>✓</span>}
      {error && <span aria-hidden style={{ color: "var(--th-tier3-text)" }}>✗</span>}
      {running && (
        <span
          aria-hidden
          style={{
            color: "var(--th-gold)",
            animation: "th-breathe 1s ease-in-out infinite alternate",
          }}
        >
          ●
        </span>
      )}
      <span style={{ color: "var(--th-mist)" }}>{text}</span>
      {timing && (
        <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>
          {timing}
        </span>
      )}
    </div>
  );
}
