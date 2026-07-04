"use client";
// URL → star opening choreography card (S-67 card A, web-control.md §2.2 grid). Static
// diagram — the described 480ms spring choreography is documented, not re-implemented here.
import { useI18n } from "../../../src/i18n/index.tsx";

export function UrlToStar(): React.ReactElement {
  const { t } = useI18n();
  return (
    <div
      style={{
        borderRadius: "var(--radius-lg)",
        background: "var(--surface-card)",
        border: "1px solid var(--th-border)",
        padding: "var(--space-4)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-3)",
      }}
    >
      <div style={{ display: "flex", alignItems: "baseline", gap: "var(--space-2)" }}>
        <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>{t("web.urlToStarTitle")}</span>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: ".14em", color: "var(--th-text-4)" }}>
          {t("web.urlToStarTag")}
        </span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "12px", color: "var(--th-text-3)" }}>
        <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", padding: "5px 10px", borderRadius: "8px", background: "var(--surface-sunken)", border: "1px solid var(--th-border)" }}>
          {t("web.urlChip")}
        </span>
        <span aria-hidden style={{ color: "var(--th-gold)", letterSpacing: "3px" }}>✦ ─ ─ ✦</span>
        <span
          aria-hidden
          style={{
            width: "46px",
            height: "34px",
            borderRadius: "8px",
            background: "var(--th-glass)",
            border: "1px solid var(--th-border-gold)",
            boxShadow: "var(--th-glow-gold)",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "10px",
            color: "var(--th-gold)",
          }}
        >
          ✦
        </span>
      </div>
      <p style={{ margin: 0, fontSize: "11.5px", lineHeight: 1.8, color: "var(--th-text-4)" }}>{t("web.urlToStarSpec")}</p>
    </div>
  );
}
