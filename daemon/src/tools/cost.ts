// Phase 4 — cost_status: the budget/router board's real backend (§5 Phase 4: "the budget/router
// board reflects real config/state"). Read-only view over the CostGovernor's ledger + config —
// per-sky and per-day spend against their budgets, and the single-call gate threshold.
import type { Tool, ToolContext } from "./registry.ts";
import type { CostGovernor } from "../permission/cost.ts";

export function createCostStatusTool(cost: CostGovernor): Tool {
  return {
    name: "cost_status",
    description:
      "Current model-spend state: per-sky spend (this sky), today's total spend, the configured per-sky/per-day " +
      "budgets, and the single-call token gate. Read-only — backs the budget board.",
    parameters: { type: "object", additionalProperties: false, properties: {} },
    tier: "read",
    async execute(_args, ctx?: ToolContext) {
      const cfg = cost.config();
      const skyId = ctx?.skyId ?? null;
      return {
        ok: true,
        skyId,
        spentThisSky: skyId ? cost.spentForSky(skyId) : null,
        spentToday: cost.spentToday(),
        budgetPerSky: cfg.budgetPerSky,
        budgetPerDay: cfg.budgetPerDay,
        gateAboveTokens: cfg.gateAboveTokens,
      };
    },
  };
}
