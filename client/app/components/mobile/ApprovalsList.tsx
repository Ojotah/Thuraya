"use client";
// Mobile approvals list (D6) — stacked tier cards awaiting a decision.
import { useI18n } from "../../../src/i18n/index.tsx";
import { GlassCard } from "../ui/GlassCard.tsx";
import { Button } from "../ui/Button.tsx";
import { TierBadge, type Tier } from "../ui/TierBadge.tsx";

const SAMPLE: { tier: Tier; summaryKey: string }[] = [
  { tier: "reversible", summaryKey: "control.installGo" },
  { tier: "destructive", summaryKey: "control.confirmRestart" },
  { tier: "system", summaryKey: "control.confirmShutdown" },
];

export function ApprovalsList(): React.ReactElement {
  const { t } = useI18n();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
      <span className="th-overline">{t("mobile.approvals")}</span>
      {SAMPLE.map((s, i) => (
        <GlassCard key={i} deep style={{ padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
            <TierBadge tier={s.tier} />
            <span style={{ fontSize: "var(--text-body-sm)", color: "var(--th-mist)" }}>{t(s.summaryKey)}</span>
          </div>
          <div style={{ display: "flex", gap: "var(--space-2)" }}>
            <Button variant={s.tier === "system" ? "critical" : s.tier === "destructive" ? "danger" : "primary"} size="s">{t("mobile.approve")}</Button>
            <Button variant="ghost" size="s">{t("mobile.reject")}</Button>
          </div>
        </GlassCard>
      ))}
    </div>
  );
}
