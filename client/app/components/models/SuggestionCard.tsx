"use client";
// Suggestion card (S-72, web-control.md §2.4 SUGGESTION card). A non-binding upgrade
// suggestion with local accept/dismiss state — no wiring, purely design-static.
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";

export function SuggestionCard(): React.ReactElement {
  const { t } = useI18n();
  const [decision, setDecision] = useState<"pending" | "switched" | "kept">("pending");

  return (
    <div
      style={{
        borderRadius: "var(--radius-xl)",
        background: "var(--surface-card)",
        border: "1px solid var(--th-border-gold)",
        boxShadow: "var(--shadow-card), var(--th-glow-gold)",
        padding: "var(--space-4)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-2)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
        <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "13px" }}>✦</span>
        <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>{t("models.suggestionTitle")}</span>
      </div>

      <p style={{ margin: 0, fontSize: "12.5px", lineHeight: 1.8, color: "var(--th-mist)" }}>
        {t("models.suggestionBody", { price: "" })}
        <span dir="ltr" style={{ fontFamily: "var(--th-mono)", color: "var(--text-gold)" }}>
          {t("models.suggestionPrice")}
        </span>
      </p>

      {decision === "pending" ? (
        <div style={{ display: "flex", gap: "var(--space-2)" }}>
          <button
            type="button"
            onClick={() => setDecision("switched")}
            style={{
              flex: 1,
              fontSize: "12px",
              fontWeight: 600,
              padding: "var(--space-2)",
              borderRadius: "11px",
              border: "none",
              background: "var(--gradient-gold)",
              color: "var(--text-on-gold)",
              cursor: "pointer",
            }}
          >
            {t("models.suggestionSwitch")}
          </button>
          <button
            type="button"
            onClick={() => setDecision("kept")}
            style={{
              fontSize: "12px",
              padding: "var(--space-2) 14px",
              borderRadius: "11px",
              border: "1px solid var(--th-border-strong)",
              background: "transparent",
              color: "var(--th-text-3)",
              cursor: "pointer",
            }}
          >
            {t("models.suggestionKeep")}
          </button>
        </div>
      ) : (
        <span style={{ fontSize: "11.5px", color: "var(--th-text-4)" }}>
          {decision === "switched" ? t("models.suggestionSwitch") : t("models.suggestionKeep")}
        </span>
      )}
    </div>
  );
}
