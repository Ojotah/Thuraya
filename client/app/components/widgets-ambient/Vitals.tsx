"use client";
// System monitors (live CPU) — الفكّة / ALPHECCA · VITALS (terminal-widgets.md §2.3.7). CPU
// random-walks every second; memory/disk/network/battery are static sample values.
import { useEffect, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { WidgetShell } from "./WidgetShell.tsx";

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

export function Vitals(): React.ReactElement {
  const { t, num } = useI18n();
  const [cpu, setCpu] = useState(42);

  useEffect(() => {
    const id = setInterval(() => {
      setCpu((c) => clamp(14, 88, c + Math.round(Math.random() * 10 - 5)));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const rows = [
    { label: t("ambient.vitals.cpu"), pct: cpu, fill: "var(--gradient-gold)", text: num(`${cpu}٪`), color: "var(--th-gold-hi)", transition: true },
    { label: t("ambient.vitals.mem"), pct: 58, fill: "var(--th-info-hi)", text: "٥٨٪", color: "var(--th-text-3)" },
    { label: t("ambient.vitals.disk"), pct: 23, fill: "var(--th-success-hi)", text: "٢٣٪", color: "var(--th-text-3)" },
    { label: t("ambient.vitals.net"), pct: 34, fill: "var(--th-code-keyword)", text: "12MB/s", color: "var(--th-text-3)" },
  ];

  return (
    <WidgetShell name={t("ambient.vitals.title")} tag={t("ambient.vitals.tag")} live>
      <div style={{ padding: "var(--space-2) var(--space-3)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
        {rows.map((r, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
            <span style={{ width: "56px", fontSize: "11px", color: "var(--th-text-3)" }}>{r.label}</span>
            <span style={{ flex: 1, height: "6px", borderRadius: "var(--radius-full)", background: "var(--th-fill-4)", overflow: "hidden" }}>
              <span
                style={{
                  display: "block",
                  height: "100%",
                  borderRadius: "var(--radius-full)",
                  width: `${r.pct}%`,
                  background: r.fill,
                  transition: r.transition ? "width 900ms var(--th-expo)" : undefined,
                }}
              />
            </span>
            <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", minWidth: "32px", color: r.color }}>{r.text}</span>
          </div>
        ))}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid var(--th-border)",
            paddingTop: "var(--space-2)",
            fontSize: "11px",
          }}
        >
          <span style={{ color: "var(--th-text-4)" }}>{t("ambient.vitals.battery")}</span>
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", color: "var(--th-success)" }}>{t("ambient.vitals.batteryStatus")}</span>
        </div>
      </div>
    </WidgetShell>
  );
}
