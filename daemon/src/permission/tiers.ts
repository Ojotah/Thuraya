// Permission tiers by BLAST RADIUS, not by tool name (§8). Every tool declares a static
// `tier`, but a tool may also carry a `resolveTier(args)` hook so the SAME tool can escalate
// per call (e.g. write_file is `reversible` when creating a new file but `destructive` when
// it would overwrite an existing one — the blast radius depends on the arguments, not the name).
//
// The engine's rule: the effective tier is the MAX of the declared tier, the per-call
// resolved tier, and any escalation forced by untrusted provenance. A tier may only ever be
// RAISED here, never lowered — a security control must fail safe.
import type { Tier, Tool } from "../tools/registry.ts";

/** Ordered by severity, low → high. Index = blast-radius rank. */
export const TIER_ORDER: Tier[] = ["read", "reversible", "destructive", "system"];

export function tierRank(t: Tier): number {
  const i = TIER_ORDER.indexOf(t);
  return i < 0 ? TIER_ORDER.length : i; // unknown → treat as most severe (fail safe)
}

/** Return the more-severe of two tiers. */
export function maxTier(a: Tier, b: Tier): Tier {
  return tierRank(a) >= tierRank(b) ? a : b;
}

/**
 * Effective tier for a specific call: never below the tool's declared tier; raised if the
 * tool's own resolveTier() says so; raised to at least `destructive` when the call is derived
 * from untrusted content (§8 prompt-injection: OCR/vision/web/file text is untrusted input).
 */
export function effectiveTier(tool: Tool, args: unknown, opts: { untrusted?: boolean } = {}): Tier {
  let tier: Tier = tool.tier;
  if (typeof tool.resolveTier === "function") {
    try {
      tier = maxTier(tier, tool.resolveTier(args));
    } catch {
      // A tier-resolver that throws must not silently downgrade — keep the declared tier.
    }
  }
  // Untrusted provenance can only raise a mutating tier's gate, never lower it. A read stays
  // read (reading is safe); anything that writes and came from untrusted text is forced to at
  // least destructive so it cannot slip through as an auto-executed reversible action.
  if (opts.untrusted && tierRank(tier) >= tierRank("reversible")) {
    tier = maxTier(tier, "destructive");
  }
  return tier;
}

// ── No raw shell to the model (§8) ───────────────────────────────────────────
// Every capability must be a named, validated tool. A generic "run any shell command"
// tool is exactly the prompt-injection escape hatch the whole tier system exists to prevent,
// so exposing one is forbidden — checked both when a tool is registered and as an invariant
// the verify harness asserts.

const RAW_SHELL_NAME = /^(shell|bash|sh|zsh|cmd|powershell|pwsh|exec|eval|system|run_?(shell|command|cmd)|spawn|subprocess)$/i;
const RAW_SHELL_HINTS =
  /(run|execute)\s+(an?\s+)?(arbitrary|any)\s+(shell|terminal|system)\s+command|arbitrary\s+command\s+execution|pipe\s+to\s+(bash|sh)/i;

/**
 * True if a tool looks like a generic raw-shell / arbitrary-command executor exposed to the
 * model. Named tools that happen to call a subprocess internally (open_file → xdg-open) are
 * fine — this only flags tools that hand the model an open shell.
 */
export function isRawShellTool(t: { name: string; description?: string }): boolean {
  if (RAW_SHELL_NAME.test(t.name)) return true;
  if (t.description && RAW_SHELL_HINTS.test(t.description)) return true;
  return false;
}

/**
 * Invariant check (§8): no tool in the registry is a generic raw-shell executor. Returns the
 * offending tool names (empty array = safe). The verify harness asserts this is empty.
 */
export function findRawShellTools(tools: Array<{ name: string; description?: string }>): string[] {
  return tools.filter(isRawShellTool).map((t) => t.name);
}
