"use client";
// Router explainer (S-72, web-control.md §2.4 ROUTER EXPLAINER). Idle Pleiades + a reasons
// list explaining the automatic model choice. Design-static.
import { useI18n } from "../../../src/i18n/index.tsx";
import { Pleiades } from "../../../src/lib/sky/react.tsx";

export function RouterExplainer(): React.ReactElement {
  const { t } = useI18n();
  const reasons = [t("models.routerReason1"), t("models.routerReason2"), t("models.routerReason3")];

  return (
    <div
      style={{
        borderRadius: "var(--radius-xl)",
        background: "var(--surface-card)",
        border: "1px solid var(--th-border)",
        boxShadow: "var(--shadow-card)",
        padding: "var(--space-4)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-2)",
      }}
    >
      <div style={{ display: "flex", alignItems: "baseline", gap: "var(--space-2)" }}>
        <span style={{ fontSize: "14px", fontWeight: 600, color: "var(--text-primary)" }}>{t("models.routerTitle")}</span>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: ".14em", color: "var(--th-text-4)" }}>{t("models.routerTag")}</span>
      </div>

      <div style={{ display: "flex", alignItems: "flex-start", gap: "var(--space-3)" }}>
        <Pleiades state="idle" scale={1.3} style={{ width: "28px", height: "24px", flexShrink: 0 }} title={t("models.router")} />
        <p style={{ margin: 0, fontSize: "12.5px", lineHeight: 1.8, color: "var(--th-mist)" }}>
          {t("models.routerExplain", { model: t("models.routerModelName") })}
        </p>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "4px",
          fontSize: "11px",
          color: "var(--th-text-4)",
          borderBlockStart: "1px solid var(--th-border)",
          paddingBlockStart: "var(--space-2)",
        }}
      >
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", letterSpacing: ".14em", color: "var(--th-text-4)" }}>
          {t("models.routerReasons")}
        </span>
        {reasons.map((r, i) => (
          <span key={i}>{r}</span>
        ))}
      </div>
    </div>
  );
}
