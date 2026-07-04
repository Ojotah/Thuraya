// Suggestion engine (§13.8). Turns aggregated signals into Suggestion[] using local heuristics
// only (§13.10 — never the paid brain). THE CORE INVARIANT: this module never mutates state.
// `apply` on a Suggestion is a descriptor of what WOULD happen; something else (the
// list_suggestions/apply_suggestion tools in tools/learning.ts) decides whether and how to
// actually apply it, after the user confirms. A suggestion that would increase ongoing token/
// cost spend is flagged `raisesCost: true` and must be confirmed through a SEPARATE gate
// (§13.7) from an ordinary suggestion.
import type { AggregatedSignals } from "./signals.ts";

export type SuggestionKind = "automate" | "reorder" | "remember" | "rule" | "reduce-friction";

/** What applying a suggestion would concretely do — a plain descriptor, not a live closure,
 *  so it can be serialized into a tool result and inspected before anything runs. */
export type ApplyDescriptor =
  | { kind: "add_rule"; rule: { when: Record<string, unknown>; then: Record<string, unknown> } }
  | { kind: "add_memory"; text: string; type: "preference" | "fact" | "procedure" }
  | { kind: "none" };

export interface Suggestion {
  id: string;
  kind: SuggestionKind;
  text: string;
  rationale: string;
  /** True when accepting this suggestion would increase ongoing cost/tokens (§13.7) — must be
   *  confirmed through a separate gate from a normal suggestion. */
  raisesCost: boolean;
  /** Descriptor of the effect of applying this suggestion. NEVER executed by this module. */
  apply: ApplyDescriptor;
}

const FREQUENT_MIN_COUNT = 5;
const FREQUENT_MIN_DAYS = 3;
const SEQUENCE_MIN_COUNT = 3;
const CORRECTION_MIN_UNDONE = 2;
const CORRECTION_MIN_BLOCKED_THEN_EXEC = 2;

function hashId(parts: (string | number)[]): string {
  // Deterministic, dependency-free id (no crypto import needed for a stable short digest).
  let h = 2166136261;
  const s = parts.join("|");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `sg-${(h >>> 0).toString(16)}`;
}

/**
 * Produce suggestions from aggregated signals. Pure function, local heuristics only. NEVER
 * applies anything — callers (tools/learning.ts) own the confirm-then-apply step.
 */
export function suggest(signals: AggregatedSignals): Suggestion[] {
  const out: Suggestion[] = [];

  // 1) Frequent, routine tool usage -> "automate this?" (reduce-friction, no cost increase:
  //    scheduling a Node-side cron trigger for an existing tool call doesn't call the model
  //    more often than the user already does it manually).
  for (const u of signals.usage) {
    if (u.count >= FREQUENT_MIN_COUNT && u.daysActive >= FREQUENT_MIN_DAYS && u.blocked === 0) {
      out.push({
        id: hashId(["automate", u.tool, u.count]),
        kind: "automate",
        text: `You've used "${u.tool}" ${u.count} times across ${u.daysActive} days — automate it as a recurring rule?`,
        rationale: `Frequency signal: count=${u.count}, daysActive=${u.daysActive}, meanIntervalMs=${u.meanIntervalMs ?? "n/a"}.`,
        raisesCost: false,
        apply: {
          kind: "add_rule",
          rule: { when: { tool: u.tool, trigger: "recurring" }, then: { action: "auto_suggest_run", tool: u.tool } },
        },
      });
    }
  }

  // 2) Recurring sequences ("you always do A then B") -> "reorder / chain these?" (reduce
  //    friction; still no cost increase — it's a UI/ordering hint, not more model calls).
  for (const s of signals.sequences) {
    if (s.count >= SEQUENCE_MIN_COUNT) {
      out.push({
        id: hashId(["reorder", ...s.pair, s.count]),
        kind: "reorder",
        text: `You tend to run "${s.pair[0]}" then "${s.pair[1]}" together (${s.count} times) — surface them as a pair?`,
        rationale: `Sequence signal: pair=${s.pair.join(" -> ")}, count=${s.count}.`,
        raisesCost: false,
        apply: {
          kind: "add_rule",
          rule: { when: { tool: s.pair[0] }, then: { action: "suggest_next", tool: s.pair[1] } },
        },
      });
    }
  }

  // 3) Corrections / undone actions -> "remember this preference?" (memory, not automatically
  //    a rule — we don't know the RIGHT default yet, only that the current one is wrong).
  for (const c of signals.corrections) {
    if (c.undone >= CORRECTION_MIN_UNDONE) {
      out.push({
        id: hashId(["remember-undo", c.tool, c.undone]),
        kind: "remember",
        text: `"${c.tool}" has been undone ${c.undone} time(s) — remember a preference to avoid repeating the same mistake?`,
        rationale: `Correction signal: undone=${c.undone} for tool "${c.tool}".`,
        raisesCost: false,
        apply: {
          kind: "add_memory",
          text: `User frequently undoes "${c.tool}" — confirm intent/params more carefully before running it.`,
          type: "preference",
        },
      });
    }
    if (c.blockedThenExecuted >= CORRECTION_MIN_BLOCKED_THEN_EXEC) {
      out.push({
        id: hashId(["rule-blocked", c.tool, c.blockedThenExecuted]),
        kind: "rule",
        text: `You've approved "${c.tool}" after a confirm gate ${c.blockedThenExecuted} time(s) — add a standing rule to pre-approve it?`,
        rationale: `Correction signal: blockedThenExecuted=${c.blockedThenExecuted} for tool "${c.tool}".`,
        // Pre-approving a gated (often destructive/system) action changes ongoing behavior in a
        // way that could increase automation-driven usage — treat as cost-relevant and gate
        // separately, even though it isn't a token-spend change per se (§13.7 "or would raise
        // ongoing usage").
        raisesCost: true,
        apply: {
          kind: "add_rule",
          rule: { when: { tool: c.tool }, then: { action: "pre_approve" } },
        },
      });
    }
  }

  // 4) Explicit negative feedback concentrated on one tool -> suggest a rule to stop/limit it.
  for (const [tool, fb] of Object.entries(signals.feedback)) {
    if (fb.negative >= 2 && fb.negative > fb.positive) {
      out.push({
        id: hashId(["feedback-negative", tool, fb.negative]),
        kind: "rule",
        text: `Feedback on "${tool}" has been mostly negative (${fb.negative} negative vs ${fb.positive} positive) — add a rule to avoid using it by default?`,
        rationale: `Feedback signal: negative=${fb.negative}, positive=${fb.positive} for tool "${tool}".`,
        raisesCost: false,
        apply: {
          kind: "add_rule",
          rule: { when: { tool }, then: { action: "avoid_by_default" } },
        },
      });
    }
  }

  return out;
}
