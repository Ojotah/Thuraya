// §11.8 HARD CONSTRAINT (verbatim, non-negotiable):
// Thuraya must NEVER use the Claude Code CLI — or any external CLI agent — as its
// engine/backend, and no feature may depend on one being installed. Toward coding agents,
// Thuraya does exactly three things: (1) write the prompt the user asks for, (2) open/manage
// the session, (3) visualize the result. Parsing is deterministic; anything needing reasoning
// uses the user-provided Model Adapter, never a CLI.
//
// This module is (2): session open/manage. It never chooses *what* to run and never inspects
// command text to decide behavior — it is a dumb, faithful pipe to a shell the USER drives
// (optionally by dictating text that Thuraya types in for them, per §11.8 "voice-friendly").
//
// TerminalSessionManager — a real shell session backed by node:child_process spawn (piped
// stdio). True interactive PTY (full terminal emulation: cursor addressing, resize-aware
// redraw, raw termios mode) needs node-pty, which is a native addon and NOT available in this
// offline, no-new-deps workspace (§ "Node ≥20 built-ins only"). Piped stdio covers the
// documented use case well: non-interactive / line-oriented command sessions with full
// scrollback, live streaming, resize notionally tracked (via $COLUMNS/$LINES + SIGWINCH) and
// clean lifecycle. Programs that need a real TTY (full-screen curses UIs, password prompts
// that check isatty) will behave differently than in a real terminal — this is a known,
// documented limitation, not a bug to silently paper over.
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { randomUUID } from "node:crypto";

export interface TerminalSessionInfo {
  id: string;
  cmd: string;
  cwd: string;
  startedAt: string;
  closedAt: string | null;
  exitCode: number | null;
}

export type TerminalDataKind = "stdout" | "stderr" | "exit" | "error";

export interface TerminalDataEvent {
  sessionId: string;
  kind: TerminalDataKind;
  chunk?: string; // for stdout/stderr
  exitCode?: number | null; // for exit
  message?: string; // for error
  ts: number;
}

type DataListener = (ev: TerminalDataEvent) => void;

interface Session {
  id: string;
  cmd: string;
  cwd: string;
  child: ChildProcessWithoutNullStreams;
  startedAt: string;
  closedAt: string | null;
  exitCode: number | null;
  scrollback: string[]; // ring buffer of raw chunks (stdout+stderr interleaved, in arrival order)
  cols: number;
  rows: number;
}

const DEFAULT_SCROLLBACK_LINES = 2000;
const MAX_CHUNK_CHARS = 4000; // cap a single scrollback entry so one giant write can't blow memory

/**
 * Manages real shell sessions for the terminal star (§11.8). Sessions live in the daemon
 * (not the client) so they keep running and keep their scrollback across a client reconnect —
 * only the WebSocket relay (see INTEGRATION note in tools/terminal.ts) needs to re-subscribe.
 */
export class TerminalSessionManager {
  private sessions = new Map<string, Session>();
  private listeners = new Set<DataListener>();
  private scrollbackLimit: number;

  constructor(opts: { scrollbackLimit?: number } = {}) {
    this.scrollbackLimit = opts.scrollbackLimit ?? DEFAULT_SCROLLBACK_LINES;
  }

  /**
   * Open a new session running `cmd` under `/bin/sh -c` (so shell operators like `;`, `&&`,
   * pipes work exactly as the user typed them — this is a faithful pipe, not a sandboxed DSL).
   * Returns the session id. `cwd`/`env` are optional overrides.
   */
  open(cmd: string, opts: { cwd?: string; env?: Record<string, string>; cols?: number; rows?: number } = {}): string {
    const id = randomUUID();
    const cwd = opts.cwd ?? process.cwd();
    const cols = opts.cols ?? 80;
    const rows = opts.rows ?? 24;
    const child = spawn("/bin/sh", ["-c", cmd], {
      cwd,
      env: { ...process.env, ...opts.env, COLUMNS: String(cols), LINES: String(rows) },
      stdio: ["pipe", "pipe", "pipe"],
    });

    const session: Session = {
      id,
      cmd,
      cwd,
      child,
      startedAt: new Date().toISOString(),
      closedAt: null,
      exitCode: null,
      scrollback: [],
      cols,
      rows,
    };
    this.sessions.set(id, session);

    child.stdout.on("data", (buf: Buffer) => this.emitData(session, "stdout", buf.toString("utf8")));
    child.stderr.on("data", (buf: Buffer) => this.emitData(session, "stderr", buf.toString("utf8")));
    child.on("error", (err) => {
      this.push(session, `[error] ${err.message}\n`);
      this.notify({ sessionId: id, kind: "error", message: err.message, ts: Date.now() });
    });
    child.on("exit", (code) => {
      session.exitCode = code;
      session.closedAt = new Date().toISOString();
      this.notify({ sessionId: id, kind: "exit", exitCode: code, ts: Date.now() });
    });

    return id;
  }

  private emitData(session: Session, kind: "stdout" | "stderr", chunk: string): void {
    this.push(session, chunk);
    this.notify({ sessionId: session.id, kind, chunk, ts: Date.now() });
  }

  private push(session: Session, chunk: string): void {
    const clipped = chunk.length > MAX_CHUNK_CHARS ? chunk.slice(0, MAX_CHUNK_CHARS) + "\n[...clipped]" : chunk;
    session.scrollback.push(clipped);
    while (session.scrollback.length > this.scrollbackLimit) session.scrollback.shift();
  }

  /** Write data (e.g. a dictated/typed prompt + newline) to a session's stdin. */
  write(id: string, data: string): boolean {
    const s = this.sessions.get(id);
    if (!s || s.closedAt) return false;
    try {
      s.child.stdin.write(data);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Notional resize: piped stdio has no TTY to ioctl, so this just updates COLUMNS/LINES
   * bookkeeping (some CLI tools read $COLUMNS at each redraw) and is a documented best-effort,
   * not a real SIGWINCH-driven resize (that requires a PTY — see module header).
   */
  resize(id: string, cols: number, rows: number): boolean {
    const s = this.sessions.get(id);
    if (!s || s.closedAt) return false;
    s.cols = cols;
    s.rows = rows;
    return true;
  }

  /** Close a session: SIGTERM, escalate to SIGKILL if it doesn't exit promptly. */
  close(id: string, killAfterMs = 2000): boolean {
    const s = this.sessions.get(id);
    if (!s) return false;
    if (s.closedAt) return true;
    try {
      s.child.kill("SIGTERM");
    } catch {
      /* already dead */
    }
    setTimeout(() => {
      if (!s.closedAt) {
        try {
          s.child.kill("SIGKILL");
        } catch {
          /* already dead */
        }
      }
    }, killAfterMs);
    return true;
  }

  /** Subscribe to data/exit/error events across ALL sessions; returns an unsubscribe fn. */
  onData(cb: DataListener): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private notify(ev: TerminalDataEvent): void {
    for (const l of this.listeners) l(ev);
  }

  info(id: string): TerminalSessionInfo | undefined {
    const s = this.sessions.get(id);
    if (!s) return undefined;
    return { id: s.id, cmd: s.cmd, cwd: s.cwd, startedAt: s.startedAt, closedAt: s.closedAt, exitCode: s.exitCode };
  }

  list(): TerminalSessionInfo[] {
    return [...this.sessions.values()].map((s) => this.info(s.id)!);
  }

  /** Full scrollback as a single string (used to hydrate a client that just (re)connected). */
  getScrollback(id: string): string | undefined {
    const s = this.sessions.get(id);
    return s ? s.scrollback.join("") : undefined;
  }

  isOpen(id: string): boolean {
    const s = this.sessions.get(id);
    return !!s && !s.closedAt;
  }
}

/** Process-wide singleton so tools/terminal.ts and the transport wiring share one manager. */
export const terminalSessions = new TerminalSessionManager();
