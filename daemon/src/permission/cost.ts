// Cost governor (§13.7) — a sibling of the permission tiers (§8). Budget per sky + per day,
// a PRE-FLIGHT token/cost estimate on every model call, and an approval gate for any call that
// exceeds the token threshold or would push spend past a budget. A misfired automation must
// never quietly burn the model budget, so — exactly like a destructive action needs a confirm —
// an over-threshold call needs explicit approval (via the same Confirmer, §4.3).
import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { ChatMessage, ModelCapabilities } from "../model/types.ts";
import type { Confirmer } from "./confirm.ts";
import type { Modality } from "../orchestrator.ts";

export interface CostConfig {
  budgetPerSky: number | null;
  budgetPerDay: number | null;
  gateAboveTokens: number;
}

export interface CostEstimate {
  tokens: number;
  cost: number;
  model: string;
}

export interface PreflightResult {
  estimate: CostEstimate;
  gated: boolean; // did a threshold/budget trip the approval gate?
  approved: boolean; // cleared to proceed?
  blocked: boolean; // blocked pending approval?
  reason: string;
  confidence?: number;
}

const DEFAULTS: CostConfig = { budgetPerSky: null, budgetPerDay: null, gateAboveTokens: 20000 };

export class CostGovernor {
  private cfg: CostConfig;

  constructor(
    private db: DatabaseSync,
    cfg: Partial<CostConfig> | undefined,
    private log: (m: string) => void = () => {},
  ) {
    this.cfg = { ...DEFAULTS, ...(cfg ?? {}) };
  }

  config(): CostConfig {
    return this.cfg;
  }

  /**
   * Near-free heuristic pre-flight estimate (§13.7, §13.10): ~4 chars/token over all message
   * text + tool payloads. No model call — estimating spend must not itself cost spend.
   */
  estimate(messages: ChatMessage[], caps: ModelCapabilities, model = "unknown"): CostEstimate {
    let chars = 0;
    for (const m of messages) {
      if (typeof m.content === "string") chars += m.content.length;
      if (m.toolCalls) chars += JSON.stringify(m.toolCalls).length;
      if (m.result !== undefined) chars += JSON.stringify(m.result).length;
    }
    const tokens = Math.ceil(chars / 4) + 8; // + small fixed overhead
    const cost = tokens * (caps.costPerToken ?? 0);
    return { tokens, cost, model };
  }

  spentForSky(skyId: string): number {
    const row = this.db.prepare("SELECT COALESCE(SUM(cost),0) AS c FROM cost_ledger WHERE session_id = ?").get(skyId) as {
      c: number;
    };
    return row.c;
  }

  spentToday(): number {
    const day = localDay();
    const row = this.db.prepare("SELECT COALESCE(SUM(cost),0) AS c FROM cost_ledger WHERE day = ?").get(day) as { c: number };
    return row.c;
  }

  /**
   * Decide whether a model call may proceed. Trips the gate when the estimate exceeds the
   * token threshold OR would push per-sky / per-day spend past budget. When gated, asks the
   * Confirmer for approval; a low-confidence or negative answer blocks the call.
   */
  async preflight(
    skyId: string | null,
    estimate: CostEstimate,
    confirmer: Confirmer,
    threshold: number,
    modality: Modality = "text",
  ): Promise<PreflightResult> {
    const reasons: string[] = [];
    if (estimate.tokens > this.cfg.gateAboveTokens) {
      reasons.push(`estimate ${estimate.tokens} tokens > gateAboveTokens ${this.cfg.gateAboveTokens}`);
    }
    if (skyId && this.cfg.budgetPerSky != null && this.spentForSky(skyId) + estimate.cost > this.cfg.budgetPerSky) {
      reasons.push(`would exceed per-sky budget ${this.cfg.budgetPerSky}`);
    }
    if (this.cfg.budgetPerDay != null && this.spentToday() + estimate.cost > this.cfg.budgetPerDay) {
      reasons.push(`would exceed per-day budget ${this.cfg.budgetPerDay}`);
    }

    if (reasons.length === 0) {
      return { estimate, gated: false, approved: true, blocked: false, reason: "under threshold and budget" };
    }

    const reason = reasons.join("; ");
    const decision = await confirmer.confirm({
      tool: "model_call",
      tier: "destructive", // spend gate carries destructive-equivalent weight (§8/§13.7)
      params: { model: estimate.model },
      summary: `This step is estimated at ~${estimate.tokens} tokens (~$${estimate.cost.toFixed(6)}). ${reason}. Approve the spend?`,
      requiresPassphrase: false,
      cost: { estTokens: estimate.tokens, estCost: estimate.cost, reason },
      skyId,
    });

    const cleared = decision.confirmed && decision.confidence >= threshold;
    if (!cleared) {
      this.log(`[cost] BLOCKED model call (${reason}); est ${estimate.tokens} tok / $${estimate.cost.toFixed(6)}`);
      return {
        estimate,
        gated: true,
        approved: false,
        blocked: true,
        reason: `cost gate not cleared (${reason})`,
        confidence: decision.confidence,
      };
    }
    return { estimate, gated: true, approved: true, blocked: false, reason: `approved over gate (${reason})`, confidence: decision.confidence };
  }

  /** Record actual (or estimated) spend against the ledger. */
  record(skyId: string | null, tokens: number, cost: number, model = "unknown"): void {
    this.db
      .prepare("INSERT INTO cost_ledger (id, session_id, day, tokens, cost, model, ts) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(`cl-${randomUUID()}`, skyId ?? null, localDay(), tokens, cost, model, new Date().toISOString());
  }
}

function localDay(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
