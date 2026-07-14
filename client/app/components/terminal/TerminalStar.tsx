"use client";
// HARD CONSTRAINT (§11.8): Thuraya must NEVER use the Claude Code CLI or any external
// CLI agent as its engine/backend. It only (1) writes the prompt, (2) opens/manages the
// session, (3) visualizes the result.
//
// Terminal star النطاق ALNITAK (S-63). A REAL, interactive shell session backed by the daemon's
// TerminalSessionManager over the WS escape hatch (sendRaw/onFrame). On mount it opens one
// persistent shell (the user's $SHELL, reading commands from stdin); the command row forwards
// each typed line to the session's stdin and the live stdout/stderr stream back into the RAW
// view. State (cd, env, variables) persists for the session's life. "+" starts a fresh session;
// "stop" ends it; "clear" wipes the local view.
//
//   client -> daemon  {type:"terminal-open", command, cwd?, cols?, rows?}
//   client -> daemon  {type:"terminal-input", sessionId, data}
//   client -> daemon  {type:"terminal-close", sessionId}
//   daemon -> client  {type:"terminal-opened", sessionId, scrollback}
//   daemon -> client  {type:"terminal-data", sessionId, kind:"stdout"|"stderr"|"exit"|"error", chunk?, ...}
// ENHANCED mode renders model-provided plan/flow steps (from daemon/src/terminal/parse.ts); with
// none it shows an honest hint — no sample data.
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { Pleiades } from "../../../src/lib/sky/react.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { Icon, Segmented } from "../ui/index.ts";

type TermMode = "raw" | "enh";

export interface TerminalStep {
  id: string;
  label: string;
  status: "pending" | "running" | "done" | "error";
  detail?: string | null;
  timing?: string;
}

export interface TerminalStarProps {
  /** Shell command to open when the star mounts. Defaults to the user's login shell reading
   *  stdin (a faithful, persistent session — §11.8: Thuraya only opens what's asked for). */
  initialCommand?: string;
  /** Parsed plan/flow steps for the ENHANCED view (from daemon/src/terminal/parse.ts output). */
  steps?: TerminalStep[];
  resultMessage?: string;
  onShowResult?: () => void;
}

// A persistent login shell that executes commands read from its stdin (the WS input path). No
// prompt/echo is emitted (we render our own), so `cd`/exports persist across typed commands.
const DEFAULT_SHELL_CMD = 'exec "${SHELL:-/bin/bash}"';

export function TerminalStar({ initialCommand, steps, resultMessage, onShowResult }: TerminalStarProps = {}): React.ReactElement {
  const { t } = useI18n();
  const { sendRaw, onFrame, status } = useWs();
  const [mode, setMode] = useState<TermMode>("raw");

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [lines, setLines] = useState<string>("");
  const [closed, setClosed] = useState(false);
  const [cmd, setCmd] = useState("");
  const sessionIdRef = useRef<string | null>(null);
  const openedRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const shellCmd = initialCommand ?? DEFAULT_SHELL_CMD;

  // Subscribe to terminal frames for our session (and terminal-opened to learn the id).
  useEffect(() => {
    const off = onFrame((frame) => {
      if (frame.type === "terminal-opened" && frame.sessionId) {
        sessionIdRef.current = frame.sessionId as string;
        setSessionId(frame.sessionId as string);
        setClosed(false);
        if (typeof frame.scrollback === "string" && frame.scrollback) setLines(frame.scrollback);
        return;
      }
      if (frame.type === "terminal-data" && frame.sessionId === sessionIdRef.current) {
        const kind = frame.kind as string;
        if (kind === "stdout" || kind === "stderr") setLines((s) => s + (frame.chunk as string));
        else if (kind === "exit") { setClosed(true); setLines((s) => s + `\n[${t("terminal.exited")}${typeof frame.exitCode === "number" ? ` ${frame.exitCode}` : ""}]\n`); }
        else if (kind === "error") setLines((s) => s + `\n[error] ${frame.message ?? "unknown error"}\n`);
      }
    });
    return off;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openSession = (command: string) => {
    setLines("");
    setClosed(false);
    sessionIdRef.current = null;
    setSessionId(null);
    sendRaw({ type: "terminal-open", command });
  };

  // Auto-open one live shell when the star mounts and the socket is ready (once).
  useEffect(() => {
    if (openedRef.current || status !== "open") return;
    openedRef.current = true;
    openSession(shellCmd);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  // Auto-scroll RAW view to the newest output.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [lines]);

  const runCommand = () => {
    const line = cmd;
    if (!sessionIdRef.current || closed) return;
    // Echo the command locally (the shell reads stdin silently), then send it + newline.
    setLines((s) => s + `\n$ ${line}\n`);
    sendRaw({ type: "terminal-input", sessionId: sessionIdRef.current, data: line + "\n" });
    setCmd("");
  };

  const handleStop = () => {
    if (sessionIdRef.current) sendRaw({ type: "terminal-close", sessionId: sessionIdRef.current });
  };
  const handleClear = () => setLines("");
  const newSession = () => { if (sessionIdRef.current) sendRaw({ type: "terminal-close", sessionId: sessionIdRef.current }); openSession(shellCmd); };

  const running = !!sessionId && !closed;

  return (
    <div
      className="th-enter-streak"
      style={{
        display: "flex", flexDirection: "column", inlineSize: "100%", blockSize: "100%", minBlockSize: "360px",
        borderRadius: "var(--radius-xl)", background: "var(--th-glass)", backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)", border: "1px solid var(--th-glass-border)", boxShadow: "var(--shadow-lg)", overflow: "hidden",
      }}
    >
      {/* Header bar */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "var(--space-3) var(--space-4)", borderBlockEnd: "1px solid var(--th-border)", gap: "var(--space-3)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", minWidth: 0 }}>
          <span style={{ display: "flex", alignItems: "center", gap: "9px" }}>
            <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "14px", textShadow: "0 0 10px rgba(212,161,58,.8)" }}>✦</span>
            <span style={{ fontSize: "14.5px", fontWeight: 600 }}>{t("terminal.starName")}</span>
            <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: ".14em", color: "var(--th-text-4)" }}>{t("terminal.starTag")}</span>
          </span>
          {/* Live session status (real, not tabs) */}
          <span dir="ltr" style={{ display: "flex", alignItems: "center", gap: "6px", fontFamily: "var(--th-mono)", fontSize: "10.5px", padding: "4px 10px", borderRadius: "8px", border: `1px solid ${running ? "var(--th-border-gold)" : "var(--th-border)"}`, background: running ? "var(--th-gold-wash-1)" : "transparent", color: running ? "var(--gold-300)" : "var(--th-text-4)" }}>
            <span aria-hidden className={running ? "th-breathe" : undefined} style={{ inlineSize: "6px", blockSize: "6px", borderRadius: "50%", background: running ? "var(--th-success-hi)" : "var(--th-text-4)" }} />
            {running ? t("terminal.sessionRunning") : t("terminal.sessionExited")}
          </span>
          <button type="button" title={t("terminal.newSession")} aria-label={t("terminal.newSession")} onClick={newSession}
            style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", padding: "5px 8px", borderRadius: "8px", border: "1px dashed var(--th-border)", background: "transparent", color: "var(--th-text-4)", cursor: "pointer" }}>
            <Icon name="plus" size={11} />
          </button>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexShrink: 0 }}>
          <Segmented size="s" value={mode} onChange={(v) => setMode(v as TermMode)}
            options={[{ value: "raw", label: t("terminal.modeRaw") }, { value: "enh", label: t("terminal.modeEnhanced") }]} />
          <button type="button" title={t("terminal.stop")} aria-label={t("terminal.stop")} onClick={handleStop} disabled={!running}
            style={{ width: "30px", height: "30px", borderRadius: "9px", border: "1px solid var(--th-tier3-border)", background: "var(--th-tier3-soft)", color: "var(--th-tier3-text)", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: running ? "pointer" : "default", opacity: running ? 1 : 0.5 }}>
            <Icon name="square" size={11} />
          </button>
          <button type="button" title={t("terminal.clear")} aria-label={t("terminal.clear")} onClick={handleClear}
            style={{ width: "30px", height: "30px", borderRadius: "9px", border: "1px solid var(--th-border-strong)", background: "rgba(255,255,255,.04)", color: "var(--th-mist)", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <Icon name="eraser" size={12} />
          </button>
        </div>
      </div>

      {mode === "raw" ? (
        <>
          <div
            ref={scrollRef}
            dir="ltr"
            className="th-scroll"
            onClick={() => inputRef.current?.focus()}
            style={{ flex: 1, minBlockSize: 0, overflowY: "auto", background: "var(--th-term-bg)", padding: "14px 18px", fontFamily: "var(--th-mono)", fontSize: "12px", lineHeight: 1.95, whiteSpace: "pre-wrap", cursor: "text" }}
          >
            {lines.length > 0 ? (
              <span style={{ color: "var(--th-code-plain)" }}>{lines}</span>
            ) : (
              <span style={{ color: "var(--th-text-4)" }}>{status === "open" ? t("terminal.starting") : t("terminal.offline")}</span>
            )}
            {running && (
              <span aria-hidden style={{ display: "inline-block", width: "8px", height: "15px", background: "var(--th-gold)", verticalAlign: "text-bottom", animation: "th-breathe .9s steps(2) infinite" }} />
            )}
          </div>
          {/* Command input — forwards each line to the session's stdin (interactive). */}
          <div dir="ltr" style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)", borderBlockStart: "1px solid var(--th-border)", background: "var(--th-term-bg)" }}>
            <span aria-hidden style={{ color: "var(--th-gold)", fontFamily: "var(--th-mono)", fontSize: "13px" }}>$</span>
            <input
              ref={inputRef}
              data-no-drag
              value={cmd}
              disabled={!running}
              placeholder={running ? t("terminal.inputPlaceholder") : t("terminal.offline")}
              onChange={(e) => setCmd(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") runCommand(); }}
              style={{ flex: 1, minWidth: 0, fontFamily: "var(--th-mono)", fontSize: "12px", background: "transparent", border: "none", outline: "none", color: "var(--th-code-plain)" }}
            />
          </div>
        </>
      ) : (
        <EnhancedView steps={steps} resultMessage={resultMessage} onShowResult={onShowResult} />
      )}
    </div>
  );
}

function EnhancedView({ steps, resultMessage, onShowResult }: { steps?: TerminalStep[]; resultMessage?: string; onShowResult?: () => void }): React.ReactElement {
  const { t } = useI18n();
  if (!steps || steps.length === 0) {
    return (
      <div className="th-scroll" style={{ flex: 1, minBlockSize: 0, overflowY: "auto", background: "var(--th-term-bg)", padding: "18px", display: "grid", placeItems: "center", textAlign: "center", color: "var(--th-text-4)", fontSize: "12.5px" }}>
        {t("terminal.enhancedEmpty")}
      </div>
    );
  }
  return (
    <div className="th-enter-settle" style={{ flex: 1, minBlockSize: 0, background: "var(--th-term-bg)", padding: "16px 18px", display: "flex", flexDirection: "column", gap: "var(--space-3)", overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
        <span style={{ inlineSize: "26px", blockSize: "22px", flexShrink: 0 }}><Pleiades state="acting" scale={1.3} /></span>
        <span style={{ fontSize: "13.5px" }}>{t("terminal.enhancedIntro")}</span>
      </div>
      <div className="th-scroll" style={{ display: "flex", flexDirection: "column", gap: "6px", paddingInlineStart: "12px", borderInlineStart: "1px solid rgba(212,161,58,.3)", overflowY: "auto", flex: 1, minBlockSize: 0 }}>
        {steps.map((s) => (
          <StepRow key={s.id} done={s.status === "done"} running={s.status === "running"} error={s.status === "error"} text={s.label} timing={s.timing} />
        ))}
      </div>
      {resultMessage && (
        <div style={{ marginTop: "auto", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "9px 14px", borderRadius: "12px", background: "var(--th-gold-wash-1)", border: "1px solid var(--th-border-gold)", gap: "var(--space-3)" }}>
          <span style={{ fontSize: "12px", color: "var(--gold-300)" }}>{resultMessage}</span>
          {onShowResult && (
            <button type="button" onClick={onShowResult} style={{ fontSize: "11.5px", fontWeight: 600, padding: "6px 14px", borderRadius: "9px", border: "none", background: "var(--gradient-gold)", color: "var(--text-on-gold)", cursor: "pointer" }}>{t("terminal.resultShow")}</button>
          )}
        </div>
      )}
    </div>
  );
}

function StepRow({ done, running, error, text, timing }: { done?: boolean; running?: boolean; error?: boolean; text: string; timing?: string }): React.ReactElement {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "9px", fontSize: "12.5px" }}>
      {done && <span aria-hidden style={{ color: "var(--th-success)" }}>✓</span>}
      {error && <span aria-hidden style={{ color: "var(--th-tier3-text)" }}>✗</span>}
      {running && <span aria-hidden style={{ color: "var(--th-gold)", animation: "th-breathe 1s ease-in-out infinite alternate" }}>●</span>}
      <span style={{ color: "var(--th-mist)" }}>{text}</span>
      {timing && <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>{timing}</span>}
    </div>
  );
}
