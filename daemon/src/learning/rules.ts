// User rules layer (§13.9). A Rule is a plain-language-backed policy entry: `when` matches a
// situation (e.g. { tool: "manage_package" }), `then` describes the effective behavior for it
// (e.g. { action: "pre_approve" }). Precedence (§13.9, verbatim):
//
//     your explicit rules  →  approved-learned rules  →  defaults
//
// A rule's `source` records which of the three tiers it came from; resolve() always prefers a
// lower precedence NUMBER (0 = user, 1 = learned, 2 = default) regardless of priority field,
// then breaks ties within the same source by `priority` (higher wins) and finally by most
// recently added. This module is a pure precedence resolver PLUS a persisted JSON-file store —
// no schema in shared/ covers rules, so this is intentionally a small local file rather than a
// new SQLite table (documented in the phase report; trivial to migrate later).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";

export type RuleSource = "user" | "learned" | "default";

export interface Rule {
  id: string;
  /** What situation this rule matches. Shape is intentionally open (e.g. { tool, action }) —
   *  matching is a simple subset-match against a candidate context object (see resolve()). */
  when: Record<string, unknown>;
  /** The effective behavior when `when` matches. Open shape, interpreted by the caller. */
  then: Record<string, unknown>;
  /** Tie-breaker within the same source; higher wins. Defaults to 0. */
  priority: number;
  source: RuleSource;
  /** Free-text description of the rule, for the rules panel (§13.9). */
  text?: string;
  createdAt: string;
}

export interface RuleInput {
  when: Record<string, unknown>;
  then: Record<string, unknown>;
  priority?: number;
  source?: RuleSource;
  text?: string;
}

const SOURCE_RANK: Record<RuleSource, number> = { user: 0, learned: 1, default: 2 };

export const DEFAULT_RULES_PATH = join(homedir(), ".local/share/thuraya/rules.json");

/** True if every key/value in `when` is present and equal in `context`. Subset match, not
 *  deep-equal — a rule can be as specific or as loose as its author wants. */
export function matches(when: Record<string, unknown>, context: Record<string, unknown>): boolean {
  return Object.entries(when).every(([k, v]) => context[k] === v);
}

/**
 * Pure precedence resolver: given a set of candidate rules and a context, return the single
 * rule that governs — user rule beats learned beats default; ties broken by priority, then by
 * most-recently-created. Returns null if nothing matches (caller falls back to hardcoded
 * default behavior, which is outside this module's concern).
 */
export function resolve(rules: Rule[], context: Record<string, unknown>): Rule | null {
  const candidates = rules.filter((r) => matches(r.when, context));
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    const bySource = SOURCE_RANK[a.source] - SOURCE_RANK[b.source];
    if (bySource !== 0) return bySource;
    const byPriority = b.priority - a.priority;
    if (byPriority !== 0) return byPriority;
    return b.createdAt.localeCompare(a.createdAt);
  });
  return candidates[0];
}

export class RulesStore {
  private rules: Rule[] = [];

  constructor(private path: string = DEFAULT_RULES_PATH) {
    this.load();
  }

  private load(): void {
    if (!existsSync(this.path)) {
      this.rules = [];
      return;
    }
    try {
      const raw = JSON.parse(readFileSync(this.path, "utf8"));
      this.rules = Array.isArray(raw) ? raw : [];
    } catch {
      this.rules = [];
    }
  }

  private persist(): void {
    const dir = dirname(this.path);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(this.path, JSON.stringify(this.rules, null, 2), "utf8");
  }

  list(): Rule[] {
    return [...this.rules];
  }

  add(input: RuleInput): Rule {
    const rule: Rule = {
      id: `rule-${randomUUID()}`,
      when: input.when,
      then: input.then,
      priority: input.priority ?? 0,
      source: input.source ?? "user",
      text: input.text,
      createdAt: new Date().toISOString(),
    };
    this.rules.push(rule);
    this.persist();
    return rule;
  }

  remove(id: string): boolean {
    const before = this.rules.length;
    this.rules = this.rules.filter((r) => r.id !== id);
    if (this.rules.length !== before) this.persist();
    return this.rules.length !== before;
  }

  /** Resolve against the currently stored rules for a given context. */
  resolve(context: Record<string, unknown>): Rule | null {
    return resolve(this.rules, context);
  }
}
