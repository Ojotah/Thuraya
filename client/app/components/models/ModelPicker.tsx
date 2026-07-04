"use client";
// Model picker (S-72, web-control.md §2.4 MODEL PICKER). Three model rows (local/mid/big),
// per-sky pinning (click to pin), local-model green accents. Design-static: reflects a config
// read, no live wiring.
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";

type ModelKey = "local" | "mid" | "big";

const MODELS: Array<{
  key: ModelKey;
  glyph: string;
  nameKey: string;
  tagKey: string;
  descKey: string;
  priceKey: string;
  local: boolean;
}> = [
  { key: "local", glyph: "◆", nameKey: "models.localName", tagKey: "models.localTag", descKey: "models.localDesc", priceKey: "models.localPrice", local: true },
  { key: "mid", glyph: "◈", nameKey: "models.midName", tagKey: "models.midTag", descKey: "models.midDesc", priceKey: "models.midPrice", local: false },
  { key: "big", glyph: "✦", nameKey: "models.bigName", tagKey: "models.bigTag", descKey: "models.bigDesc", priceKey: "models.bigPrice", local: false },
];

export function ModelPicker(): React.ReactElement {
  const { t } = useI18n();
  const [model, setModel] = useState<ModelKey>("local");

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
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: "var(--space-2)" }}>
          <span style={{ fontSize: "15px", fontWeight: 600, color: "var(--text-primary)" }}>{t("models.pickerTitle")}</span>
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: ".14em", color: "var(--th-text-4)" }}>{t("models.pickerTag")}</span>
        </div>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>{t("models.pinnedTo")}</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
        {MODELS.map((m) => {
          const selected = model === m.key;
          const tagColor = m.local ? "var(--th-success)" : "var(--th-text-3)";
          const tagBorder = m.local ? "var(--th-success)" : "var(--th-border-strong)";
          const priceColor = m.local ? "var(--th-success)" : "var(--th-gold-hi)";
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => setModel(m.key)}
              style={{
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "var(--space-3)",
                padding: "var(--space-3) 14px",
                borderRadius: "14px",
                border: `1px solid ${selected ? "var(--th-border-gold)" : "var(--th-border)"}`,
                background: selected ? "var(--th-gold-wash-1)" : "transparent",
                transition: "all 240ms var(--th-expo)",
                textAlign: "start",
              }}
            >
              <span
                aria-hidden
                style={{
                  width: "34px",
                  height: "34px",
                  flexShrink: 0,
                  borderRadius: "10px",
                  display: "grid",
                  placeItems: "center",
                  fontSize: "14px",
                  background: selected ? "var(--gradient-gold)" : "var(--th-fill-2)",
                  color: selected ? "var(--text-on-gold)" : "var(--th-mist)",
                }}
              >
                {m.glyph}
              </span>
              <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: "3px", minWidth: 0 }}>
                <span style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                  <span style={{ fontSize: "13.5px", fontWeight: 600, color: "var(--text-primary)" }}>{t(m.nameKey)}</span>
                  <span
                    style={{
                      fontFamily: "var(--th-mono)",
                      fontSize: "9px",
                      letterSpacing: ".12em",
                      padding: "2px var(--space-2)",
                      borderRadius: "var(--radius-full)",
                      border: `1px solid ${tagBorder}`,
                      color: tagColor,
                    }}
                  >
                    {m.local ? t("models.local") : t(m.tagKey)}
                  </span>
                </span>
                <span style={{ fontSize: "11px", color: "var(--th-text-4)" }}>{t(m.descKey)}</span>
              </span>
              <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "2px", flexShrink: 0 }}>
                <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "11px", color: priceColor }}>
                  {t(m.priceKey)}
                </span>
                <span style={{ fontSize: "12px", color: "var(--th-gold)", minHeight: "14px" }}>
                  {selected ? t("models.pinnedMark") : ""}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
