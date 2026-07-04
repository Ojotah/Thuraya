"use client";
// Gold slider with an Arabic-Indic-aware % readout (S-12). Uses the i18n numeral helper.
import { useI18n } from "../../../src/i18n/index.tsx";
import { formatPercent } from "../../../src/lib/numerals.ts";

export function Slider({
  value,
  onChange,
  min = 0,
  max = 100,
  showPercent = true,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  showPercent?: boolean;
  label?: string;
}): React.ReactElement {
  const { lang } = useI18n();
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", inlineSize: "100%" }}>
      {label && <span style={{ fontSize: "var(--text-body-sm)", color: "var(--text-secondary)" }}>{label}</span>}
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(+e.target.value)}
        className="th-range th-focusable"
        style={{ flex: 1, accentColor: "var(--th-gold)", background: "transparent" }}
      />
      {showPercent && (
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "var(--text-caption)", color: "var(--th-gold-mid)", minInlineSize: "3ch", textAlign: "end" }}>
          {formatPercent(pct, { lang })}
        </span>
      )}
    </div>
  );
}
