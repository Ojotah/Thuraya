"use client";
// Weather — الطرف / ALTARF · WEATHER (terminal-widgets.md §2.3.2). Static sample data — no
// weather data source exists yet (client-state.md §3.2); cadence label documents the intended
// refresh rhythm for when a real provider lands.
import { useI18n } from "../../../src/i18n/index.tsx";
import { WidgetShell } from "./WidgetShell.tsx";

export function Weather(): React.ReactElement {
  const { t } = useI18n();
  const days = [
    { label: t("ambient.weather.day1"), glyph: "☀", temp: "٣١°" },
    { label: t("ambient.weather.day2"), glyph: "☁", temp: "٢٨°" },
    { label: t("ambient.weather.day3"), glyph: "☂", temp: "٢٢°" },
    { label: t("ambient.weather.day4"), glyph: "☀", temp: "٢٦°" },
  ];
  return (
    <WidgetShell name={t("ambient.weather.title")} tag={t("ambient.weather.tag")} cadence={t("ambient.weather.cadence")}>
      <div style={{ padding: "var(--space-3)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontFamily: "var(--th-mono)", fontSize: "30px", fontWeight: 700, color: "var(--th-gold-hi)" }}>
              {t("ambient.weather.temp")}
            </div>
            <div style={{ fontSize: "12px", color: "var(--th-text-3)" }}>{t("ambient.weather.caption")}</div>
          </div>
          <span
            aria-hidden
            className="th-breathe"
            style={{ fontSize: "30px", color: "var(--th-gold)", textShadow: "0 0 16px rgba(212,161,58,.7)" }}
          >
            ☾
          </span>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            borderTop: "1px solid var(--th-border)",
            paddingTop: "var(--space-2)",
          }}
        >
          {days.map((d, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
              <span style={{ fontSize: "10px", color: "var(--th-text-4)" }}>{d.label}</span>
              <span style={{ fontSize: "12px" }}>{d.glyph}</span>
              <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-3)" }}>{d.temp}</span>
            </div>
          ))}
        </div>
      </div>
    </WidgetShell>
  );
}
