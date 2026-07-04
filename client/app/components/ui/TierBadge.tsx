"use client";
// Permission-tier badge م١–م٤ (S-14). Escalation is by glow, not by shouting (D26): tier 1
// benign mist, tier 2 gold, tier 3 red, tier 4 crimson + breathing glow.
import { useI18n } from "../../../src/i18n/index.tsx";

export type Tier = "read" | "reversible" | "destructive" | "system";

const MAP: Record<Tier, { key: string; color: string; bg: string; border: string; breathe?: boolean }> = {
  read: { key: "tier1.badge", color: "var(--th-tier1)", bg: "var(--th-fill-2)", border: "var(--th-border)" },
  reversible: { key: "tier2.badge", color: "var(--th-gold-mid)", bg: "var(--th-gold-wash-2)", border: "var(--th-border-gold)" },
  destructive: { key: "tier3.badge", color: "var(--th-tier3-text)", bg: "var(--th-tier3-soft)", border: "var(--th-tier3-border)" },
  system: { key: "tier4.badge", color: "var(--th-tier4-text)", bg: "var(--th-tier4-soft)", border: "var(--th-tier4-border-strong)", breathe: true },
};

export function TierBadge({ tier }: { tier: Tier }): React.ReactElement {
  const { t } = useI18n();
  const m = MAP[tier];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        fontFamily: "var(--th-mono)",
        fontSize: "var(--text-overline)",
        letterSpacing: "var(--tracking-overline)",
        padding: "2px var(--space-2)",
        borderRadius: "var(--radius-full)",
        color: m.color,
        background: m.bg,
        border: `1px solid ${m.border}`,
        animation: m.breathe ? "th-breathe 1.4s var(--th-expo) infinite alternate" : undefined,
      }}
    >
      {t(m.key)}
    </span>
  );
}
