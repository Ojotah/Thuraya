"use client";
// News — الرشاء / ALRESCHA · NEWS (terminal-widgets.md §2.3.11). Static sample headlines — no
// news data source exists yet.
import { useI18n } from "../../../src/i18n/index.tsx";
import { WidgetShell } from "./WidgetShell.tsx";

export function News(): React.ReactElement {
  const { t } = useI18n();
  const items = [
    { headline: t("ambient.news.item1"), meta: t("ambient.news.meta1") },
    { headline: t("ambient.news.item2"), meta: t("ambient.news.meta2") },
    { headline: t("ambient.news.item3"), meta: t("ambient.news.meta3") },
  ];
  return (
    <WidgetShell name={t("ambient.news.title")} tag={t("ambient.news.tag")} cadence={t("ambient.news.cadence")}>
      <div style={{ padding: "var(--space-2) var(--space-3)", display: "flex", flexDirection: "column" }}>
        {items.map((it, i) => (
          <div
            key={i}
            style={{
              padding: "8px 0",
              borderBottom: i < items.length - 1 ? "1px solid var(--th-border)" : undefined,
              display: "flex",
              flexDirection: "column",
              gap: "2px",
              transition: "opacity var(--th-fast)",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.opacity = ".85"; }}
            onMouseLeave={(e) => { e.currentTarget.style.opacity = "1"; }}
          >
            <span style={{ fontSize: "12px", lineHeight: 1.6 }}>{it.headline}</span>
            <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", color: "var(--th-text-4)" }}>{it.meta}</span>
          </div>
        ))}
      </div>
    </WidgetShell>
  );
}
