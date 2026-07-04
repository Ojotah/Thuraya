"use client";
// Providers / API keys (S-73, web-control.md §2.4 API KEYS / PROVIDERS). Healthy + expired
// provider rows, a masked key (LTR mono), an add-key input, and the local-encryption note.
// Design-static.
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { Input } from "../ui/index.ts";

export function Providers(): React.ReactElement {
  const { t } = useI18n();
  const [newKey, setNewKey] = useState("");

  return (
    <div
      style={{
        borderRadius: "var(--radius-xl)",
        background: "var(--surface-card)",
        border: "1px solid var(--th-border)",
        boxShadow: "var(--shadow-card)",
        padding: "var(--space-5)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-3)",
      }}
    >
      <div style={{ display: "flex", alignItems: "baseline", gap: "var(--space-2)" }}>
        <span style={{ fontSize: "14px", fontWeight: 600, color: "var(--text-primary)" }}>{t("models.providersTitle")}</span>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: ".14em", color: "var(--th-text-4)" }}>{t("models.providersTag")}</span>
      </div>

      {/* Healthy provider row */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--space-3)",
          padding: "var(--space-3) 12px",
          borderRadius: "12px",
          border: "1px solid var(--th-border)",
          background: "var(--surface-sunken)",
        }}
      >
        <span
          aria-hidden
          style={{
            width: "26px",
            height: "26px",
            flexShrink: 0,
            borderRadius: "8px",
            display: "grid",
            placeItems: "center",
            fontSize: "11px",
            background: "var(--th-gold-wash-1)",
            border: "1px solid var(--th-border-gold)",
            color: "var(--th-gold)",
          }}
        >
          ✦
        </span>
        <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 }}>
          <span style={{ fontSize: "12.5px", fontWeight: 600, color: "var(--text-primary)" }}>{t("models.providerPrimary")}</span>
          <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>
            {t("models.providerPrimaryKey")}
          </span>
        </span>
        <span
          style={{
            fontFamily: "var(--th-mono)",
            fontSize: "9px",
            letterSpacing: ".12em",
            padding: "2px 9px",
            borderRadius: "var(--radius-full)",
            border: "1px solid var(--th-success)",
            color: "var(--th-success)",
            flexShrink: 0,
          }}
        >
          {t("models.keyHealthy")} · {t("models.providerWorking")}
        </span>
      </div>

      {/* Expired provider row */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--space-3)",
          padding: "var(--space-3) 12px",
          borderRadius: "12px",
          border: "1px solid var(--th-border)",
          background: "var(--surface-sunken)",
        }}
      >
        <span
          aria-hidden
          style={{
            width: "26px",
            height: "26px",
            flexShrink: 0,
            borderRadius: "8px",
            display: "grid",
            placeItems: "center",
            fontSize: "11px",
            background: "rgba(143,184,255,.12)",
            border: "1px solid rgba(143,184,255,.4)",
            color: "var(--th-info-hi)",
          }}
        >
          ◈
        </span>
        <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 }}>
          <span style={{ fontSize: "12.5px", fontWeight: 600, color: "var(--text-primary)" }}>{t("models.providerImage")}</span>
          <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-tier3-text)" }}>
            {t("models.providerExpired")}
          </span>
        </span>
        <span
          style={{
            fontFamily: "var(--th-mono)",
            fontSize: "9px",
            letterSpacing: ".12em",
            padding: "2px 9px",
            borderRadius: "var(--radius-full)",
            border: "1px solid var(--th-tier3-border)",
            color: "var(--th-tier3-text)",
            flexShrink: 0,
          }}
        >
          {t("models.keyExpired")}
        </span>
        <button
          type="button"
          style={{
            fontSize: "10.5px",
            padding: "4px 12px",
            borderRadius: "var(--radius-full)",
            border: "1px solid var(--th-border-gold)",
            background: "var(--th-gold-wash-1)",
            color: "var(--gold-300)",
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          {t("models.providerRenew")}
        </button>
      </div>

      {/* Add-key row */}
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
        <Input
          dir="ltr"
          value={newKey}
          onChange={(e) => setNewKey(e.target.value)}
          placeholder={t("models.providerAddPlaceholder")}
          style={{ fontFamily: "var(--th-mono)", fontSize: "11.5px" }}
        />
        <button
          type="button"
          style={{
            fontSize: "12px",
            fontWeight: 600,
            padding: "9px 16px",
            borderRadius: "11px",
            border: "none",
            background: "var(--gradient-gold)",
            color: "var(--text-on-gold)",
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          {t("models.providerAdd")}
        </button>
      </div>

      <span style={{ fontSize: "10.5px", color: "var(--th-text-4)" }}>{t("models.localEncryption")}</span>
    </div>
  );
}
