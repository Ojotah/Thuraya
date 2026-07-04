"use client";
// comparison widget (S-48, terminal-widgets.md §2.2.2 MINTAKA results table): mono header
// row, gold-hi mono counts, ▲green/▼red Arabic-Indic % trend. Pure render of `data`.
import { useI18n } from "../../../src/i18n/index.tsx";
import { WidgetShell, type WidgetState } from "./WidgetShell.tsx";

export interface ComparisonRow {
  category: string;
  count: number;
  trend: "up" | "down" | "flat";
  trendPercent: number;
}

export interface ComparisonData {
  columns?: { category: string; count: string; trend: string };
  rows: ComparisonRow[];
}

export function Comparison({
  data,
  stream,
  name = "المنطقة",
  annotation = "MINTAKA · RESULTS",
  state = "ready",
}: {
  data: ComparisonData;
  stream?: string | null;
  name?: string;
  annotation?: string;
  state?: WidgetState;
}): React.ReactElement {
  const { t, num } = useI18n();
  const rows = data.rows ?? [];
  const cols = data.columns ?? { category: t("timeline.filterTier"), count: "#", trend: "%" };

  return (
    <WidgetShell name={name} annotation={annotation} state={rows.length === 0 ? "empty" : state}>
      <div style={{ fontSize: "12px" }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr auto auto",
            gap: "10px",
            padding: "7px var(--space-3)",
            fontFamily: "var(--th-mono)",
            fontSize: "9.5px",
            letterSpacing: ".12em",
            color: "var(--th-text-4)",
            background: "var(--surface-sunken)",
            borderRadius: "var(--radius-sm)",
          }}
        >
          <span>{cols.category}</span>
          <span>{cols.count}</span>
          <span>{cols.trend}</span>
        </div>
        {rows.map((row, i) => (
          <div
            key={i}
            className="th-enter-streak"
            style={{
              display: "grid",
              gridTemplateColumns: "1fr auto auto",
              gap: "10px",
              padding: "8px var(--space-3)",
              borderBlockStart: "1px solid var(--th-border)",
              animationDelay: `${i * 60}ms`,
            }}
          >
            <span style={{ color: "var(--th-mist)" }}>{row.category}</span>
            <span style={{ fontFamily: "var(--th-mono)", color: "var(--th-gold-hi)" }}>{num(row.count, true)}</span>
            <span
              style={{
                color: row.trend === "up" ? "var(--th-success-hi)" : row.trend === "down" ? "var(--th-tier3-text)" : "var(--th-text-4)",
              }}
            >
              {row.trend === "up" ? "▲" : row.trend === "down" ? "▼" : "—"} {num(row.trendPercent)}٪
            </span>
          </div>
        ))}
      </div>
      {/* P6 wires `stream` for live row updates. */}
    </WidgetShell>
  );
}
