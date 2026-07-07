"use client";
// News — الرشاء / ALRESCHA · NEWS (terminal-widgets.md §2.3.11), Phase 4: REAL.
// Live from the daemon's get_news tool (configured RSS/Atom feeds). Headlines are UNTRUSTED
// data — rendered as plain text only. Honest not-configured / offline states.
import { useI18n } from "../../../src/i18n/index.tsx";
import { WidgetShell } from "./WidgetShell.tsx";
import { useWidgetData } from "./useWidgetData.ts";

interface NewsItem { title: string; link: string | null; published: string | null; source: string }
interface NewsData { ok?: boolean; configured?: boolean; items?: NewsItem[] }

function ago(iso: string | null, t: (k: string, v?: Record<string, string | number>) => string): string {
  if (!iso) return "";
  const ms = Date.now() - Date.parse(iso);
  if (Number.isNaN(ms)) return "";
  const h = Math.floor(ms / 3600000);
  if (h < 1) return t("ambient.news.justNow");
  if (h < 24) return t("ambient.news.hoursAgo", { n: h });
  return t("ambient.news.daysAgo", { n: Math.floor(h / 24) });
}

export function News(): React.ReactElement {
  const { t } = useI18n();
  const { data, error, loading } = useWidgetData<NewsData>("get_news", {}, 10 * 60 * 1000);

  const body = () => {
    if (loading && !data) return <State text={`${t("ambient.loading")}…`} />;
    if (error && data?.configured === false) return <State text={t("ambient.news.unconfigured")} />;
    if (error || !data?.items || data.items.length === 0) return <State text={t("ambient.offline")} />;
    return (
      <div style={{ padding: "var(--space-2) var(--space-3)", display: "flex", flexDirection: "column" }}>
        {data.items.slice(0, 6).map((it, i, arr) => (
          <a key={i} href={it.link ?? undefined} target="_blank" rel="noreferrer"
            style={{ padding: "8px 0", borderBottom: i < arr.length - 1 ? "1px solid var(--th-border)" : undefined, display: "flex", flexDirection: "column", gap: "2px", textDecoration: "none", color: "inherit" }}>
            <span style={{ fontSize: "12px", lineHeight: 1.6, color: "var(--th-text-2)" }}>{it.title}</span>
            <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", color: "var(--th-text-4)" }} dir="ltr">{it.source} · {ago(it.published, t)}</span>
          </a>
        ))}
      </div>
    );
  };

  return (
    <WidgetShell name={t("ambient.news.title")} tag={t("ambient.news.tag")} cadence={t("ambient.news.cadence")} live={!!data?.items?.length}>
      {body()}
    </WidgetShell>
  );
}

function State({ text }: { text: string }): React.ReactElement {
  return <div style={{ padding: "var(--space-4)", textAlign: "center", color: "var(--th-text-4)", fontSize: "12px" }}>{text}</div>;
}
