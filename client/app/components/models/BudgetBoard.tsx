"use client";
// Budget dashboard (web-control.md §2.4), Phase 4: REAL.
// Live from the daemon's cost_status tool: per-sky spend, today's spend, configured budgets, and
// the single-call token gate. Progress bars only when a budget exists; honest zero/uncapped states.
import { useI18n } from "../../../src/i18n/index.tsx";
import { GlassCard } from "../ui/index.ts";
import { useWidgetData } from "../widgets-ambient/useWidgetData.ts";

interface CostData {
  ok?: boolean;
  spentThisSky?: number | null;
  spentToday?: number | null;
  budgetPerSky?: number | null;
  budgetPerDay?: number | null;
  gateAboveTokens?: number;
}

export function BudgetBoard(): React.ReactElement {
  const { t, num } = useI18n();
  const { data, loading, error } = useWidgetData<CostData>("cost_status", {}, 30000);

  const money = (v: number | null | undefined) => (v == null ? "$0.00" : `$${v.toFixed(4)}`);

  return (
    <GlassCard>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "11px var(--space-4)", borderBlockEnd: "1px solid var(--th-border)" }}>
        <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "13px" }}>✦</span>
        <span style={{ fontSize: "13.5px", fontWeight: 600 }}>{t("budget.title")}</span>
      </div>
      <div style={{ padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
        {loading && !data && <span style={{ fontSize: "12px", color: "var(--th-text-4)" }}>{t("ambient.loading")}…</span>}
        {error && <span style={{ fontSize: "12px", color: "var(--th-text-4)" }}>{t("ambient.offline")}</span>}
        {data && (
          <>
            <Metric label={t("budget.spentSky")} value={money(data.spentThisSky)} budget={data.budgetPerSky} spent={data.spentThisSky ?? 0} num={num} t={t} />
            <Metric label={t("budget.spentToday")} value={money(data.spentToday)} budget={data.budgetPerDay} spent={data.spentToday ?? 0} num={num} t={t} />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--th-text-3)", borderTop: "1px solid var(--th-border)", paddingTop: "var(--space-2)" }}>
              <span>{t("budget.gate")}</span>
              <span style={{ fontFamily: "var(--th-mono)" }}>{data.gateAboveTokens ? `${num(data.gateAboveTokens)} ${t("budget.tokens")}` : "—"}</span>
            </div>
          </>
        )}
      </div>
    </GlassCard>
  );
}

function Metric({ label, value, budget, spent, num, t }: { label: string; value: string; budget: number | null | undefined; spent: number; num: (n: number) => string; t: (k: string) => string }): React.ReactElement {
  const pct = budget && budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : null;
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--th-text-3)" }}>
        <span>{label}</span>
        <span style={{ fontFamily: "var(--th-mono)" }}>{value}{budget != null ? ` / $${budget}` : ` · ${t("budget.uncapped")}`}</span>
      </div>
      {pct != null && (
        <span style={{ display: "block", height: "5px", borderRadius: "var(--radius-full)", background: "var(--th-fill-4)", overflow: "hidden", marginTop: "4px" }}>
          <span style={{ display: "block", height: "100%", width: `${pct}%`, background: pct > 90 ? "var(--th-error-hi)" : "var(--gradient-gold)" }} />
        </span>
      )}
    </div>
  );
}
