"use client";
// Budget dashboard (S-73, web-control.md §2.4 BUDGET DASHBOARD). A budget ring, per-sky
// spend bars, and a 90% threshold chip that escalates to a tier-3 badge. Design-static.
import { CountdownRing, TierBadge } from "../ui/index.ts";
import { useI18n } from "../../../src/i18n/index.tsx";

const BUDGET_PCT = 0.64;

const BARS: Array<{ labelKey: string; pct: number; color: string; amount: string; amountColor: string }> = [
  { labelKey: "models.budgetWork", pct: 0.68, color: "var(--gradient-gold)", amount: "$4.38", amountColor: "var(--th-gold-hi)" },
  { labelKey: "models.budgetResearch", pct: 0.26, color: "var(--th-info-hi)", amount: "$1.66", amountColor: "var(--th-text-3)" },
  { labelKey: "models.budgetMedia", pct: 0.06, color: "var(--th-success-hi)", amount: "$0.38", amountColor: "var(--th-text-3)" },
];

export function BudgetBoard(): React.ReactElement {
  const { t } = useI18n();
  const nearLimit = BUDGET_PCT >= 0.9;

  return (
    <div
      style={{
        borderRadius: "var(--radius-xl)",
        background: "var(--surface-card)",
        border: "1px solid var(--th-border)",
        boxShadow: "var(--shadow-card)",
        padding: "var(--space-5)",
        display: "flex",
        gap: "var(--space-5)",
        alignItems: "center",
      }}
    >
      <CountdownRing progress={BUDGET_PCT} r={22} width={9} size={110} stroke="var(--th-gold)" track="var(--th-track)">
        <span style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
          <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "17px", fontWeight: 700, color: "var(--th-gold-hi)" }}>
            {Math.round(BUDGET_PCT * 100)}%
          </span>
          <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "8.5px", color: "var(--th-text-4)" }}>
            {t("models.budgetTotal")}
          </span>
        </span>
      </CountdownRing>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: "var(--space-2)" }}>
          <span style={{ fontSize: "14px", fontWeight: 600, color: "var(--text-primary)" }}>{t("models.budgetTitle")}</span>
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: ".14em", color: "var(--th-text-4)" }}>{t("models.budgetTag")}</span>
        </div>

        {BARS.map((b) => (
          <div key={b.labelKey} style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
            <span style={{ width: "76px", fontSize: "11.5px", color: "var(--th-text-3)", flexShrink: 0 }}>{t(b.labelKey)}</span>
            <span style={{ flex: 1, height: "6px", borderRadius: "var(--radius-full)", background: "var(--th-track)", overflow: "hidden" }}>
              <span style={{ display: "block", height: "100%", borderRadius: "var(--radius-full)", width: `${b.pct * 100}%`, background: b.color }} />
            </span>
            <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: b.amountColor, flexShrink: 0 }}>
              {b.amount}
            </span>
          </div>
        ))}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "var(--space-2)",
            padding: "7px var(--space-3)",
            borderRadius: "10px",
            background: "var(--th-gold-wash-1)",
            border: "1px solid var(--th-border-gold)",
            marginBlockStart: "2px",
          }}
        >
          <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "11px" }}>!</span>
          <span style={{ fontSize: "11px", color: "var(--gold-300)", flex: 1 }}>{t("models.budgetThreshold")}</span>
          {nearLimit && <TierBadge tier="destructive" />}
        </div>
      </div>
    </div>
  );
}
