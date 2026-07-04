"use client";
// Stocks — سعد الملك / SADALMELIK · MARKETS (terminal-widgets.md §2.3.10). Static sample data
// — no market data source exists yet. LTR island (ticker symbols/prices are Latin/mono).
import { useI18n } from "../../../src/i18n/index.tsx";
import { WidgetShell } from "./WidgetShell.tsx";

const ROWS = [
  { ticker: "AAPL", points: "0,14 12,10 24,12 36,6 48,8 60,3", stroke: "var(--th-success-hi)", price: "241.80", change: "+1.4%" },
  { ticker: "BTC", points: "0,4 12,8 24,6 36,12 48,10 60,15", stroke: "var(--th-tier3-text)", price: "96,412", change: "−2.1%" },
  { ticker: "TSLA", points: "0,12 12,13 24,9 36,10 48,5 60,6", stroke: "var(--th-success-hi)", price: "312.44", change: "+0.6%" },
];

export function Stocks(): React.ReactElement {
  const { t } = useI18n();
  return (
    <WidgetShell name={t("ambient.stocks.title")} tag={t("ambient.stocks.tag")} cadence={t("ambient.stocks.cadence")} dir="ltr">
      <div style={{ padding: "var(--space-2) var(--space-3)", display: "flex", flexDirection: "column" }}>
        {ROWS.map((r, i) => (
          <div
            key={r.ticker}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--space-2)",
              padding: "7px 0",
              borderBottom: i < ROWS.length - 1 ? "1px solid var(--th-border)" : undefined,
            }}
          >
            <span style={{ fontFamily: "var(--th-mono)", fontSize: "11px", width: "48px" }}>{r.ticker}</span>
            <svg width={60} height={18} viewBox="0 0 60 18" aria-hidden>
              <polyline points={r.points} fill="none" stroke={r.stroke} strokeWidth={1.5} />
            </svg>
            <span style={{ fontFamily: "var(--th-mono)", fontSize: "11px", marginLeft: "auto", color: "var(--th-mist)" }}>{r.price}</span>
            <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: r.stroke }}>{r.change}</span>
          </div>
        ))}
      </div>
    </WidgetShell>
  );
}
