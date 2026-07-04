// Learning/personalization/memory/rules tools (§13.8, §13.9, §3.8, P15). These are the ONLY
// way the model can touch the learning system: it can read suggestions and memory, and it can
// apply/edit/delete — but every mutation is `reversible` tier (goes through the same
// SecurityEngine choke point as any other tool) and a cost-raising suggestion additionally
// refuses to apply unless the caller explicitly sets `confirm_cost_increase: true` — a SEPARATE
// gate from the tier confirm (§13.7 "segmented learning").
//
// This module never imports a provider SDK and never calls a model — it is pure local
// heuristics + file I/O (§13.10).
import type { Tool } from "./registry.ts";
import type { AuditEntry } from "../permission/audit.ts";
import { aggregateSignals, type FeedbackSignal } from "../learning/signals.ts";
import { suggest, type Suggestion } from "../learning/suggest.ts";
import { RulesStore, type RuleSource } from "../learning/rules.ts";
import { MemoryStore, type MemoryType } from "../learning/memory.ts";

export interface LearningToolsDeps {
  /** Reads the audit log this suggestion pass should learn from. Injected so the daemon can
   *  pass `() => auditLog.list(sessionId, limit)` — signals.ts itself takes a plain array. */
  readAuditEntries: () => AuditEntry[];
  /** Optional explicit-feedback reader; defaults to none (no feedback channel exists yet). */
  readFeedback?: () => FeedbackSignal[];
  rulesStore: RulesStore;
  memoryStore: MemoryStore;
}

/** Recompute suggestions fresh from the audit log every call — no cache, no staleness (the
 *  aggregation is cheap local counting, §13.10). Suggestions are NEVER persisted as "pending" —
 *  they are derived on demand so there's nothing to go stale or need cleanup. */
function computeSuggestions(deps: LearningToolsDeps): Suggestion[] {
  const entries = deps.readAuditEntries();
  const feedback = deps.readFeedback?.() ?? [];
  const signals = aggregateSignals(entries, feedback);
  return suggest(signals);
}

export function createLearningTools(deps: LearningToolsDeps): Tool[] {
  const listSuggestionsTool: Tool = {
    name: "list_suggestions",
    description:
      "List current local, suggest-only recommendations derived from usage/feedback/correction/outcome " +
      "signals in the audit log (§13.8). Read-only — nothing is applied. A suggestion flagged " +
      "raisesCost needs a separate confirm to apply.",
    parameters: { type: "object", additionalProperties: false, properties: {} },
    tier: "read",
    async execute() {
      const suggestions = computeSuggestions(deps);
      return { ok: true, suggestions, count: suggestions.length };
    },
  };

  const applySuggestionTool: Tool = {
    name: "apply_suggestion",
    description:
      "Apply one previously listed suggestion by id (§13.8). Suggestions never auto-apply — this is the " +
      "explicit confirm step. If the suggestion raises ongoing cost/usage, it refuses unless " +
      "confirm_cost_increase is also set to true (a SEPARATE gate from the normal tool-tier confirm, §13.7).",
    parameters: {
      type: "object",
      required: ["suggestion_id"],
      additionalProperties: false,
      properties: {
        suggestion_id: { type: "string", description: "The id of a suggestion returned by list_suggestions." },
        confirm_cost_increase: {
          type: "boolean",
          description: "Must be true to apply a suggestion flagged raisesCost. Ignored otherwise.",
        },
      },
    },
    tier: "reversible",
    confirmSummary(args: unknown) {
      const { suggestion_id } = args as { suggestion_id: string };
      return `Apply learned suggestion "${suggestion_id}"? It will be added to your rules/memory and can be removed later.`;
    },
    async execute(args: unknown) {
      const { suggestion_id, confirm_cost_increase = false } = args as {
        suggestion_id: string;
        confirm_cost_increase?: boolean;
      };
      const suggestions = computeSuggestions(deps);
      const match = suggestions.find((s) => s.id === suggestion_id);
      if (!match) {
        return { ok: false, error: `No current suggestion with id "${suggestion_id}". Call list_suggestions again — suggestions are recomputed each time.` };
      }
      if (match.raisesCost && !confirm_cost_increase) {
        return {
          ok: false,
          gated: true,
          error:
            "This suggestion raises ongoing cost/usage and needs a separate confirmation (§13.7). " +
            "Re-call apply_suggestion with confirm_cost_increase: true to proceed.",
          suggestion: match,
        };
      }

      if (match.apply.kind === "add_rule") {
        const rule = deps.rulesStore.add({
          when: match.apply.rule.when,
          then: match.apply.rule.then,
          source: "learned" as RuleSource,
          text: match.text,
        });
        return { ok: true, applied: "add_rule", rule };
      }
      if (match.apply.kind === "add_memory") {
        const mem = deps.memoryStore.capture({ type: match.apply.type, text: match.apply.text, source: "suggestion" });
        return { ok: true, applied: "add_memory", memory: mem };
      }
      return { ok: true, applied: "none", note: "Suggestion had no concrete effect to apply." };
    },
  };

  const listMemoryTool: Tool = {
    name: "list_memory",
    description: "List captured memory items (preferences/facts/procedures) from the review/edit panel (§3.8).",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        type: { type: "string", enum: ["preference", "fact", "procedure"], description: "Optional filter by memory type." },
      },
    },
    tier: "read",
    async execute(args: unknown) {
      const { type } = (args ?? {}) as { type?: MemoryType };
      const items = deps.memoryStore.list(type ? { type } : undefined);
      return { ok: true, items, count: items.length };
    },
  };

  const editMemoryTool: Tool = {
    name: "edit_memory",
    description: "Edit the text or type of an existing memory item by id (§3.8 review/edit panel).",
    parameters: {
      type: "object",
      required: ["id"],
      additionalProperties: false,
      properties: {
        id: { type: "string" },
        text: { type: "string" },
        type: { type: "string", enum: ["preference", "fact", "procedure"] },
      },
    },
    tier: "reversible",
    confirmSummary(args: unknown) {
      const { id } = args as { id: string };
      return `Edit memory item ${id}?`;
    },
    async execute(args: unknown) {
      const { id, text, type } = args as { id: string; text?: string; type?: MemoryType };
      const updated = deps.memoryStore.edit(id, { text, type });
      if (!updated) return { ok: false, error: `No memory item with id "${id}".` };
      return { ok: true, memory: updated };
    },
  };

  const deleteMemoryTool: Tool = {
    name: "delete_memory",
    description: "Delete a memory item by id (§3.8 review/edit panel). Reversible only in the sense that it goes through the confirm gate; the item itself is not recoverable.",
    parameters: {
      type: "object",
      required: ["id"],
      additionalProperties: false,
      properties: { id: { type: "string" } },
    },
    tier: "reversible",
    confirmSummary(args: unknown) {
      const { id } = args as { id: string };
      return `Delete memory item ${id}? This cannot be undone.`;
    },
    async execute(args: unknown) {
      const { id } = args as { id: string };
      const removed = deps.memoryStore.delete(id);
      if (!removed) return { ok: false, error: `No memory item with id "${id}".` };
      return { ok: true, deleted: id };
    },
  };

  const addRuleTool: Tool = {
    name: "add_rule",
    description:
      "Add a user rule to the personal policy layer (§13.9). A user rule always overrides any learned " +
      "suggestion or default behavior for the same situation.",
    parameters: {
      type: "object",
      required: ["when", "then"],
      additionalProperties: false,
      properties: {
        when: { type: "object", description: "Situation to match, e.g. {\"tool\": \"manage_package\"}." },
        then: { type: "object", description: "Effective behavior when it matches, e.g. {\"action\": \"pre_approve\"}." },
        priority: { type: "number", description: "Tie-breaker among rules from the same source; higher wins." },
        text: { type: "string", description: "Plain-language description of the rule for the rules panel." },
      },
    },
    tier: "reversible",
    confirmSummary(args: unknown) {
      const { text, when, then } = args as { text?: string; when: unknown; then: unknown };
      return `Add rule: ${text ?? `${JSON.stringify(when)} -> ${JSON.stringify(then)}`}`;
    },
    async execute(args: unknown) {
      const { when, then, priority, text } = args as {
        when: Record<string, unknown>;
        then: Record<string, unknown>;
        priority?: number;
        text?: string;
      };
      const rule = deps.rulesStore.add({ when, then, priority, text, source: "user" });
      return { ok: true, rule };
    },
  };

  const listRulesTool: Tool = {
    name: "list_rules",
    description: "List all rules in the personal policy layer (§13.9), across user/learned/default sources.",
    parameters: { type: "object", additionalProperties: false, properties: {} },
    tier: "read",
    async execute() {
      const rules = deps.rulesStore.list();
      return { ok: true, rules, count: rules.length };
    },
  };

  return [listSuggestionsTool, applySuggestionTool, listMemoryTool, editMemoryTool, deleteMemoryTool, addRuleTool, listRulesTool];
}
