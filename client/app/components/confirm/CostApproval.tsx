"use client";
// Cost-approval surface (S-26): $ hero, tokens, budget-remaining, reason, approve/cap/cancel.
// Shown ahead of (or nested within) a tier dialog whenever request.cost is present.
import { useI18n } from "../../../src/i18n/index.tsx";
import { Button } from "../ui/index.ts";

export function CostApproval({
  cost,
  onApprove,
  onCap,
  onCancel,
}: {
  cost: { estTokens: number; estCost: number; reason: string };
  onApprove: () => void;
  onCap: () => void;
  onCancel: () => void;
}): React.ReactElement {
  const { t, num } = useI18n();
  const priceLabel = `$${cost.estCost.toFixed(2)}`;
  return (
    <div
      style={{
        borderRadius: "var(--radius-lg)",
        background: "var(--surface-sunken)",
        border: "1px solid var(--th-border-gold)",
        padding: "var(--space-4)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-3)",
      }}
    >
      <div style={{ fontSize: "var(--text-body-sm)", color: "var(--text-secondary)" }}>{t("cost.title")}</div>

      <div style={{ display: "flex", alignItems: "baseline", gap: "var(--space-3)" }}>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "26px", fontWeight: "var(--weight-bold)", color: "var(--text-gold)" }}>
          {priceLabel}
        </span>
        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", color: "var(--text-tertiary)" }}>
            ~{num(cost.estTokens, true)} {t("cost.estTokens")}
          </span>
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", color: "var(--text-faint)" }}>
            {t("cost.reason")}: {cost.reason}
          </span>
        </div>
      </div>

      <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap" }}>
        <Button variant="primary" size="m" style={{ flex: 1 }} onClick={onApprove}>
          {t("cost.approve")} &middot; {priceLabel}
        </Button>
        <Button variant="secondary" size="m" onClick={onCap}>
          {t("cost.cap")}
        </Button>
        <Button variant="ghost" size="m" onClick={onCancel}>
          {t("cost.cancel")}
        </Button>
      </div>
    </div>
  );
}
