// Terminal tools (§11.8, P14). terminal_open/terminal_write/terminal_close let the model do
// EXACTLY the three things §11.8 allows toward coding agents / any CLI: write the prompt into
// a session, open/manage that session, and (via daemon/src/terminal/parse.ts, called by the
// transport layer — not here) visualize the result. This file never parses or reasons about
// output, and never runs a command itself outside a named session the user/model explicitly
// opened — see the §11.8 constraint comment atop ../terminal/session.ts and ../terminal/parse.ts.
//
// tier: terminal_open is "system" (it spawns an arbitrary shell command — maximal blast radius,
// §8) so the security engine always gates it. terminal_write/terminal_close operate on an
// already-open, already-approved session, so they are "reversible" (closing/writing to a shell
// you already opened is not itself a new escalation) — the security engine still logs everything
// (§8 audit).
import type { Tool } from "./registry.ts";
import { terminalSessions, type TerminalSessionManager } from "../terminal/session.ts";

export const terminalOpenTool: Tool = {
  name: "terminal_open",
  description:
    "Open a new terminal session running a shell command (via /bin/sh -c), with piped stdio " +
    "and scrollback. Use this to write and run a prompt/command the user asked for — e.g. " +
    "launching a coding-agent CLI the user has installed themselves. Thuraya never chooses to " +
    "run such a CLI as its own engine; this only opens what the user explicitly asked for. " +
    "Returns a session id used by terminal_write/terminal_close.",
  parameters: {
    type: "object",
    required: ["command"],
    additionalProperties: false,
    properties: {
      command: { type: "string", description: "Shell command line to run, e.g. 'echo hi; ls'." },
      cwd: { type: "string", description: "Working directory (defaults to the daemon's cwd)." },
      cols: { type: "number", description: "Terminal width hint in columns (default 80)." },
      rows: { type: "number", description: "Terminal height hint in rows (default 24)." },
    },
  },
  tier: "system",
  confirmSummary(args: unknown): string {
    const { command, cwd } = args as { command: string; cwd?: string };
    return `Open a terminal session running: ${command}${cwd ? ` (cwd: ${cwd})` : ""}`;
  },
  async execute(args: unknown) {
    const { command, cwd, cols, rows } = args as { command: string; cwd?: string; cols?: number; rows?: number };
    try {
      const id = terminalSessions.open(command, { cwd, cols, rows });
      return { ok: true, sessionId: id, command, cwd: cwd ?? process.cwd() };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  },
};

export const terminalWriteTool: Tool = {
  name: "terminal_write",
  description:
    "Write text into an already-open terminal session's stdin — e.g. type a dictated prompt " +
    "for the user (§11.8: 'write the prompt the user asks for'), followed by a newline to submit " +
    "it. Does not create a session; terminal_open must be called first.",
  parameters: {
    type: "object",
    required: ["sessionId", "data"],
    additionalProperties: false,
    properties: {
      sessionId: { type: "string", description: "Session id returned by terminal_open." },
      data: { type: "string", description: "Text to write. Include a trailing newline to submit a line." },
    },
  },
  tier: "reversible",
  async execute(args: unknown) {
    const { sessionId, data } = args as { sessionId: string; data: string };
    const ok = terminalSessions.write(sessionId, data);
    return ok ? { ok: true, sessionId } : { ok: false, error: `No open session ${sessionId}` };
  },
};

export const terminalResizeTool: Tool = {
  name: "terminal_resize",
  description: "Notify a terminal session of a new column/row size (best-effort; see session.ts limitations for piped-stdio sessions).",
  parameters: {
    type: "object",
    required: ["sessionId", "cols", "rows"],
    additionalProperties: false,
    properties: {
      sessionId: { type: "string" },
      cols: { type: "number" },
      rows: { type: "number" },
    },
  },
  tier: "reversible",
  async execute(args: unknown) {
    const { sessionId, cols, rows } = args as { sessionId: string; cols: number; rows: number };
    const ok = terminalSessions.resize(sessionId, cols, rows);
    return ok ? { ok: true, sessionId, cols, rows } : { ok: false, error: `No open session ${sessionId}` };
  },
};

export const terminalCloseTool: Tool = {
  name: "terminal_close",
  description: "Close a terminal session (SIGTERM, escalating to SIGKILL if it doesn't exit).",
  parameters: {
    type: "object",
    required: ["sessionId"],
    additionalProperties: false,
    properties: {
      sessionId: { type: "string", description: "Session id returned by terminal_open." },
    },
  },
  tier: "reversible",
  async execute(args: unknown) {
    const { sessionId } = args as { sessionId: string };
    const ok = terminalSessions.close(sessionId);
    return ok ? { ok: true, sessionId } : { ok: false, error: `No such session ${sessionId}` };
  },
};

export const terminalTools: Tool[] = [terminalOpenTool, terminalWriteTool, terminalResizeTool, terminalCloseTool];

/** Re-exported so daemon.ts can wire the manager's onData(...) into the connection hub without
 *  reaching into terminal/session.ts directly (keeps the tools module the integration seam). */
export { terminalSessions };
export type { TerminalSessionManager };
