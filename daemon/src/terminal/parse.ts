// §11.8 HARD CONSTRAINT (verbatim, non-negotiable):
// Thuraya must NEVER use the Claude Code CLI — or any external CLI agent — as its
// engine/backend, and no feature may depend on one being installed. Toward coding agents,
// Thuraya does exactly three things: (1) write the prompt the user asks for, (2) open/manage
// the session, (3) visualize the result. Parsing is deterministic; anything needing reasoning
// uses the user-provided Model Adapter, never a CLI.
//
// This module is the deterministic half of (3): pure string -> structured-result | null
// functions. No process spawning, no CLI invocation, no network calls, no model calls. If a
// piece of output isn't mechanically parseable (a diff, a JSON blob with a known shape), it is
// simply left as raw text for the RAW view — reasoning about *arbitrary* prose output is
// explicitly out of scope here and belongs to the user-provided Model Adapter, never this file.
import type { Visualization } from "@thuraya/shared";

// ── Unified diff parsing ─────────────────────────────────────────────────────

export type DiffFileStatus = "created" | "modified" | "deleted" | "renamed";

export interface DiffHunkLine {
  kind: "context" | "add" | "del";
  text: string;
  oldLine: number | null;
  newLine: number | null;
}

export interface DiffHunk {
  header: string; // e.g. "@@ -12,4 +12,5 @@"
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffHunkLine[];
}

export interface DiffFile {
  oldPath: string | null;
  newPath: string | null;
  path: string; // display path (newPath, falling back to oldPath)
  status: DiffFileStatus;
  hunks: DiffHunk[];
  additions: number;
  deletions: number;
}

export interface ParsedDiff {
  files: DiffFile[];
  totalAdditions: number;
  totalDeletions: number;
}

const DIFF_GIT_RE = /^diff --git a\/(.+?) b\/(.+)$/;
const OLD_FILE_RE = /^--- (?:a\/(.+)|(\/dev\/null))/;
const NEW_FILE_RE = /^\+\+\+ (?:b\/(.+)|(\/dev\/null))/;
const HUNK_HEADER_RE = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)$/;

/**
 * Parse unified-diff text (as produced by `git diff`, `diff -u`, or a coding agent's diff
 * output) into a structured `ParsedDiff`. Returns null if the text contains no recognizable
 * diff hunks at all — callers should fall back to raw text display in that case.
 */
export function parseUnifiedDiff(text: string): ParsedDiff | null {
  if (!text || !/^(diff --git|--- |\+\+\+ |@@ )/m.test(text)) return null;

  const lines = text.split(/\r?\n/);
  const files: DiffFile[] = [];
  let current: DiffFile | null = null;
  let currentHunk: DiffHunk | null = null;
  let oldLineNo = 0;
  let newLineNo = 0;

  const finishHunk = () => {
    if (current && currentHunk) current.hunks.push(currentHunk);
    currentHunk = null;
  };
  const finishFile = () => {
    finishHunk();
    if (current) files.push(current);
    current = null;
  };

  for (const raw of lines) {
    const gitMatch = DIFF_GIT_RE.exec(raw);
    if (gitMatch) {
      finishFile();
      current = {
        oldPath: gitMatch[1],
        newPath: gitMatch[2],
        path: gitMatch[2],
        status: gitMatch[1] === gitMatch[2] ? "modified" : "renamed",
        hunks: [],
        additions: 0,
        deletions: 0,
      };
      continue;
    }

    const oldMatch = OLD_FILE_RE.exec(raw);
    if (oldMatch) {
      if (!current) current = { oldPath: null, newPath: null, path: "", status: "modified", hunks: [], additions: 0, deletions: 0 };
      current.oldPath = oldMatch[2] ? null : oldMatch[1] ?? null;
      if (oldMatch[2]) current.status = "created";
      continue;
    }
    const newMatch = NEW_FILE_RE.exec(raw);
    if (newMatch) {
      if (!current) current = { oldPath: null, newPath: null, path: "", status: "modified", hunks: [], additions: 0, deletions: 0 };
      current.newPath = newMatch[2] ? null : newMatch[1] ?? null;
      if (newMatch[2]) current.status = "deleted";
      current.path = current.newPath ?? current.oldPath ?? "";
      continue;
    }

    const hunkMatch = HUNK_HEADER_RE.exec(raw);
    if (hunkMatch) {
      finishHunk();
      if (!current) current = { oldPath: null, newPath: null, path: "(unknown)", status: "modified", hunks: [], additions: 0, deletions: 0 };
      oldLineNo = Number(hunkMatch[1]);
      newLineNo = Number(hunkMatch[3]);
      currentHunk = {
        header: raw,
        oldStart: oldLineNo,
        oldLines: hunkMatch[2] ? Number(hunkMatch[2]) : 1,
        newStart: newLineNo,
        newLines: hunkMatch[4] ? Number(hunkMatch[4]) : 1,
        lines: [],
      };
      continue;
    }

    if (currentHunk && current) {
      if (raw.startsWith("+") && !raw.startsWith("+++")) {
        currentHunk.lines.push({ kind: "add", text: raw.slice(1), oldLine: null, newLine: newLineNo });
        current.additions++;
        newLineNo++;
      } else if (raw.startsWith("-") && !raw.startsWith("---")) {
        currentHunk.lines.push({ kind: "del", text: raw.slice(1), oldLine: oldLineNo, newLine: null });
        current.deletions++;
        oldLineNo++;
      } else if (raw.startsWith(" ") || raw === "") {
        currentHunk.lines.push({ kind: "context", text: raw.slice(1), oldLine: oldLineNo, newLine: newLineNo });
        oldLineNo++;
        newLineNo++;
      }
      // Lines like "\ No newline at end of file" are ignored.
    }
  }
  finishFile();

  if (files.length === 0) return null;

  // A file with a "created" `---` marker but no explicit oldPath and zero old-side lines is a
  // pure addition; likewise "deleted" for the new side. status was already flagged from the
  // /dev/null markers above; this just normalizes files where only hunks (no ---/+++) appeared.
  for (const f of files) {
    if (!f.path) f.path = f.newPath ?? f.oldPath ?? "(unknown)";
  }

  return {
    files,
    totalAdditions: files.reduce((s, f) => s + f.additions, 0),
    totalDeletions: files.reduce((s, f) => s + f.deletions, 0),
  };
}

/** Convenience: just the created/modified/deleted file list (for a file-tree-style summary). */
export function diffFileStatuses(diff: ParsedDiff): { path: string; status: DiffFileStatus }[] {
  return diff.files.map((f) => ({ path: f.path, status: f.status }));
}

// ── Agent JSON output parsing ────────────────────────────────────────────────
// Shapes loosely modeled on the kind of `--output-format json` a coding-agent CLI *might*
// emit (a final result summary, and/or a stream of tool-call/step events). We do not invoke,
// depend on, or assume any specific CLI is installed (§11.8) — this only interprets JSON text
// that already exists (piped in by the user, or captured from a session's stdout).

export interface AgentResultSummary {
  kind: "result";
  success: boolean;
  summary: string | null;
  durationMs: number | null;
  costUsd: number | null;
  totalTokens: number | null;
  numTurns: number | null;
  toolUses: { name: string; input?: unknown }[];
}

export interface AgentStepEvent {
  kind: "step";
  step: string;
  status: "pending" | "running" | "done" | "error";
  detail: string | null;
}

export type ParsedAgentEvent = AgentResultSummary | AgentStepEvent;

/**
 * Parse one JSON blob (a single `stream-json` line, or a whole `--output-format json` result)
 * into a normalized event. Returns null if `text` isn't valid JSON or doesn't match a
 * recognized shape.
 */
export function parseAgentJson(text: string): ParsedAgentEvent | null {
  let obj: unknown;
  try {
    obj = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof obj !== "object" || obj === null) return null;
  const o = obj as Record<string, unknown>;

  // Final-result shape: { type: "result", subtype, is_error, result, duration_ms,
  //   total_cost_usd, usage: { ... }, num_turns }  (matches the general shape of a CLI coding
  // agent's `--output-format json` summary object, without depending on any specific one).
  if (o.type === "result" || (typeof o.result === "string" && "is_error" in o)) {
    const usage = (o.usage ?? {}) as Record<string, unknown>;
    const inputTok = typeof usage.input_tokens === "number" ? usage.input_tokens : 0;
    const outputTok = typeof usage.output_tokens === "number" ? usage.output_tokens : 0;
    return {
      kind: "result",
      success: o.is_error === undefined ? true : !o.is_error,
      summary: typeof o.result === "string" ? o.result : null,
      durationMs: typeof o.duration_ms === "number" ? o.duration_ms : null,
      costUsd: typeof o.total_cost_usd === "number" ? o.total_cost_usd : null,
      totalTokens: inputTok || outputTok ? inputTok + outputTok : null,
      numTurns: typeof o.num_turns === "number" ? o.num_turns : null,
      toolUses: [],
    };
  }

  // A tool-use / step event, e.g. { type: "tool_use", name: "Edit", input: {...} } or
  // { type: "assistant", message: { content: [{ type: "tool_use", name, input }] } }.
  const toolUse = extractToolUse(o);
  if (toolUse) {
    return { kind: "step", step: toolUse.name, status: "done", detail: summarizeToolInput(toolUse.input) };
  }

  // A generic progress/status line some agents emit: { status: "...", message: "..." }.
  if (typeof o.status === "string") {
    const status = normalizeStepStatus(o.status);
    return { kind: "step", step: (o.step as string) ?? (o.message as string) ?? o.status, status, detail: (o.message as string) ?? null };
  }

  return null;
}

function extractToolUse(o: Record<string, unknown>): { name: string; input: unknown } | null {
  if (o.type === "tool_use" && typeof o.name === "string") return { name: o.name, input: o.input };
  const message = o.message as Record<string, unknown> | undefined;
  const content = message?.content;
  if (Array.isArray(content)) {
    for (const c of content) {
      if (c && typeof c === "object" && (c as Record<string, unknown>).type === "tool_use") {
        const rec = c as Record<string, unknown>;
        if (typeof rec.name === "string") return { name: rec.name, input: rec.input };
      }
    }
  }
  return null;
}

function summarizeToolInput(input: unknown): string | null {
  if (input === undefined) return null;
  try {
    const s = JSON.stringify(input);
    return s.length > 200 ? s.slice(0, 200) + "…" : s;
  } catch {
    return null;
  }
}

function normalizeStepStatus(s: string): AgentStepEvent["status"] {
  const low = s.toLowerCase();
  if (low.includes("error") || low.includes("fail")) return "error";
  if (low.includes("done") || low.includes("complete") || low.includes("success")) return "done";
  if (low.includes("run") || low.includes("progress") || low.includes("start")) return "running";
  return "pending";
}

/**
 * Parse a whole stream of agent JSON output (newline-delimited JSON, i.e. `stream-json`) into
 * an ordered list of events. Non-JSON / unrecognized lines are skipped, not thrown on.
 */
export function parseAgentJsonStream(text: string): ParsedAgentEvent[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map(parseAgentJson)
    .filter((e): e is ParsedAgentEvent => e !== null);
}

// ── Mapping to the frozen Visualization envelope (§18.3) ────────────────────
// The Visualization.type enum is frozen to: plan_flow | progress | file_tree | gauges |
// comparison | timeline | media. We reuse those types rather than invent new ones:
//   - a diff's changed-file list  -> file_tree (created/modified/deleted per node)
//   - an agent run's step events  -> plan_flow (steps as nodes with status) + progress
//   - an agent result summary     -> gauges (cost/tokens/duration) + a timeline entry

export function diffToFileTreeVisualization(diff: ParsedDiff, stream: string | null = null): Visualization {
  return {
    type: "file_tree",
    data: {
      root: ".",
      entries: diff.files.map((f) => ({
        path: f.path,
        type: "file",
        change: f.status,
        additions: f.additions,
        deletions: f.deletions,
      })),
      totals: { additions: diff.totalAdditions, deletions: diff.totalDeletions, files: diff.files.length },
    },
    stream,
  };
}

export function agentStepsToPlanFlowVisualization(events: AgentStepEvent[], stream: string | null = null): Visualization {
  return {
    type: "plan_flow",
    data: {
      nodes: events.map((e, i) => ({
        id: `step-${i}`,
        label: e.step,
        status: e.status,
        detail: e.detail,
      })),
      edges: events.slice(1).map((_, i) => ({ from: `step-${i}`, to: `step-${i + 1}` })),
    },
    stream,
  };
}

export function agentResultToGaugesVisualization(result: AgentResultSummary, stream: string | null = null): Visualization {
  return {
    type: "gauges",
    data: {
      gauges: [
        { id: "cost", label: "cost_usd", value: result.costUsd ?? 0, unit: "usd" },
        { id: "tokens", label: "total_tokens", value: result.totalTokens ?? 0, unit: "tokens" },
        { id: "duration", label: "duration_ms", value: result.durationMs ?? 0, unit: "ms" },
        { id: "turns", label: "num_turns", value: result.numTurns ?? 0, unit: "turns" },
      ],
      success: result.success,
      summary: result.summary,
    },
    stream,
  };
}

/**
 * Convenience: run the full deterministic pipeline over a chunk of agent JSON stream output
 * and return whichever visualizations it mechanically maps to (empty array if none matched).
 * This is the single entry point the terminal tools / client mapping code should call.
 */
export function agentOutputToVisualizations(text: string, stream: string | null = null): Visualization[] {
  const events = parseAgentJsonStream(text);
  if (events.length === 0) return [];

  const steps = events.filter((e): e is AgentStepEvent => e.kind === "step");
  const results = events.filter((e): e is AgentResultSummary => e.kind === "result");

  const out: Visualization[] = [];
  if (steps.length > 0) out.push(agentStepsToPlanFlowVisualization(steps, stream));
  for (const r of results) out.push(agentResultToGaugesVisualization(r, stream));
  return out;
}
