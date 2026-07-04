"use client";
// Calendar — المنكب / MENKIB · CALENDAR (terminal-widgets.md §2.3.4). Static July 2026 sample
// month; "today" and the event-dot day are fixed per the design's demo data.
import { useI18n } from "../../../src/i18n/index.tsx";
import { WidgetShell } from "./WidgetShell.tsx";

const WEEKDAYS = ["س", "أ", "ن", "ث", "ر", "خ", "ج"];
const ROW1 = ["٢٨", "٢٩", "٣٠", "١", "٢", "٣", "٤"];
const ROW2 = ["٥", "٦", "٧", "٨", "٩", "١٠", "١١"];
const TODAY = "٢";
const EVENT_DOT_DAY = "٦";

export function Calendar(): React.ReactElement {
  const { t } = useI18n();
  const agenda = [
    { bar: "var(--th-gold)", title: t("ambient.calendar.event1"), time: "١٤:٠٠" },
    { bar: "var(--th-info-hi)", title: t("ambient.calendar.event2"), time: "١٦:٣٠" },
  ];
  return (
    <WidgetShell name={t("ambient.calendar.title")} tag={t("ambient.calendar.tag")} cadence={t("ambient.calendar.month")}>
      <div style={{ padding: "var(--space-2) var(--space-3)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(7, 1fr)",
            gap: "3px",
            textAlign: "center",
            fontFamily: "var(--th-mono)",
            fontSize: "9.5px",
          }}
        >
          {WEEKDAYS.map((w, i) => (
            <div key={i} style={{ color: "var(--th-text-4)" }}>{w}</div>
          ))}
          {[...ROW1, ...ROW2].map((d, i) => {
            const isToday = d === TODAY && i < 7;
            const hasDot = d === EVENT_DOT_DAY && i < 7;
            return (
              <div
                key={i}
                style={{
                  position: "relative",
                  padding: "3px 0",
                  borderRadius: isToday ? "var(--radius-sm)" : undefined,
                  background: isToday ? "var(--gradient-gold)" : undefined,
                  color: isToday ? "var(--text-on-gold)" : "var(--th-text-3)",
                  fontWeight: isToday ? 700 : 400,
                }}
              >
                {d}
                {hasDot && (
                  <span
                    aria-hidden
                    style={{
                      position: "absolute",
                      insetBlockEnd: 0,
                      insetInlineStart: "50%",
                      transform: "translateX(-50%)",
                      width: "3px",
                      height: "3px",
                      borderRadius: "var(--radius-full)",
                      background: "var(--th-gold)",
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
        <div
          style={{
            borderTop: "1px solid var(--th-border)",
            paddingTop: "var(--space-2)",
            display: "flex",
            flexDirection: "column",
            gap: "5px",
          }}
        >
          {agenda.map((a, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", fontSize: "11.5px" }}>
              <span style={{ width: "3px", height: "16px", borderRadius: "2px", background: a.bar, display: "inline-block" }} />
              <span>{a.title}</span>
              <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)", marginInlineStart: "auto" }}>
                {a.time}
              </span>
            </div>
          ))}
        </div>
      </div>
    </WidgetShell>
  );
}
