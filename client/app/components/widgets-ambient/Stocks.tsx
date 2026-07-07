"use client";
// Stocks — سعد الملك / SADALMELIK · MARKETS (terminal-widgets.md §2.3.10), Phase 4: REAL.
// Live from the daemon's get_markets tool (Stooq, configured symbols). LTR island (symbols are
// Latin/mono). Honest not-configured / offline states — never sample prices.
import { useI18n } from "../../../src/i18n/index.tsx";
import { WidgetShell } from "./WidgetShell.tsx";
import { useWidgetData } from "./useWidgetData.ts";

interface Quote { symbol: string; close: number | null; open: number | null; change_pct: number | null; available: boolean }
interface MarketData { ok?: boolean; configured?: boolean; quotes?: Quote[] }

export function Stocks(): React.ReactElement {
  const { t } = useI18n();
  const { data, error, loading } = useWidgetData<MarketData>("get_markets", {}, 60000);

  const body = () => {
    if (loading && !data) return <State text={`${t("ambient.loading")}…`} />;
    if (error && data?.configured === false) return <State text={t("ambient.stocks.unconfigured")} />;
    if (error || !data?.quotes) return <State text={t("ambient.offline")} />;
    const quotes = data.quotes.filter((q) => q.available);
    if (quotes.length === 0) return <State text={t("ambient.offline")} />;
    return (
      <div style={{ padding: "var(--space-2) var(--space-3)", display: "flex", flexDirection: "column" }}>
        {quotes.map((q, i) => {
          const up = (q.change_pct ?? 0) >= 0;
          const color = up ? "var(--th-success-hi)" : "var(--th-tier3-text)";
          return (
            <div key={q.symbol} style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "7px 0", borderBottom: i < quotes.length - 1 ? "1px solid var(--th-border)" : undefined }}>
              <span style={{ fontFamily: "var(--th-mono)", fontSize: "11px", width: "72px", textTransform: "uppercase", overflow: "hidden", textOverflow: "ellipsis" }}>{q.symbol.replace(/\.[a-z]+$/i, "")}</span>
              <span style={{ fontFamily: "var(--th-mono)", fontSize: "11px", marginLeft: "auto", color: "var(--th-mist)" }}>{q.close?.toLocaleString("en-US", { maximumFractionDigits: 2 })}</span>
              <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color, minWidth: "48px", textAlign: "end" }}>{up ? "+" : ""}{(q.change_pct ?? 0).toFixed(1)}%</span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <WidgetShell name={t("ambient.stocks.title")} tag={t("ambient.stocks.tag")} cadence={t("ambient.stocks.cadence")} dir="ltr" live={!!data?.quotes?.some((q) => q.available)}>
      {body()}
    </WidgetShell>
  );
}

function State({ text }: { text: string }): React.ReactElement {
  return <div style={{ padding: "var(--space-4)", textAlign: "center", color: "var(--th-text-4)", fontSize: "12px" }} dir="rtl">{text}</div>;
}
