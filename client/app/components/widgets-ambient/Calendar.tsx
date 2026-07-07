"use client";
// Calendar — المنكب / MENKIB · CALENDAR (terminal-widgets.md §2.3.4), Phase 4: REAL.
// Real current-month grid (today highlighted), locale-aware weekday names, and real event dots +
// upcoming agenda from the daemon PIM store (list_events for the visible month).
import { useMemo } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { WidgetShell } from "./WidgetShell.tsx";
import { useWidgetData } from "./useWidgetData.ts";

interface CalEvent { id: string; title: string; start: string; end?: string | null; location?: string | null }
interface EventsData { ok?: boolean; events?: CalEvent[] }

export function Calendar(): React.ReactElement {
  const { t, num, lang } = useI18n();
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const first = new Date(year, month, 1);
  const to = new Date(year, month + 1, 0);
  const { data } = useWidgetData<EventsData>("list_events", { from: `${year}-${String(month + 1).padStart(2, "0")}-01`, to: `${year}-${String(month + 1).padStart(2, "0")}-${String(to.getDate()).padStart(2, "0")}` }, 5 * 60 * 1000);

  const events = data?.events ?? [];
  const dayHasEvent = useMemo(() => {
    const set = new Set<number>();
    for (const e of events) { const d = new Date(e.start); if (d.getFullYear() === year && d.getMonth() === month) set.add(d.getDate()); }
    return set;
  }, [events, year, month]);

  const weekdays = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(lang === "ar" ? "ar" : "en", { weekday: "narrow" });
    return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2023, 0, 1 + i))); // Jan 1 2023 = Sunday
  }, [lang]);

  const cells: (number | null)[] = [];
  for (let i = 0; i < first.getDay(); i++) cells.push(null);
  for (let d = 1; d <= to.getDate(); d++) cells.push(d);

  const upcoming = events.filter((e) => new Date(e.start) >= new Date(now.getFullYear(), now.getMonth(), now.getDate())).slice(0, 3);
  const monthLabel = new Intl.DateTimeFormat(lang === "ar" ? "ar" : "en", { month: "long", year: "numeric" }).format(now);

  return (
    <WidgetShell name={t("ambient.calendar.title")} tag={t("ambient.calendar.tag")} cadence={monthLabel}>
      <div style={{ padding: "var(--space-2) var(--space-3)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "3px", textAlign: "center", fontFamily: "var(--th-mono)", fontSize: "9.5px" }}>
          {weekdays.map((w, i) => <div key={i} style={{ color: "var(--th-text-4)" }}>{w}</div>)}
          {cells.map((d, i) => {
            const isToday = d === now.getDate();
            const hasDot = d != null && dayHasEvent.has(d);
            return (
              <div key={i} style={{ position: "relative", padding: "3px 0", borderRadius: isToday ? "var(--radius-sm)" : undefined, background: isToday ? "var(--gradient-gold)" : undefined, color: isToday ? "var(--text-on-gold)" : "var(--th-text-3)", fontWeight: isToday ? 700 : 400 }}>
                {d != null ? num(d) : ""}
                {hasDot && <span aria-hidden style={{ position: "absolute", insetBlockEnd: 0, insetInlineStart: "50%", transform: "translateX(-50%)", width: "3px", height: "3px", borderRadius: "var(--radius-full)", background: isToday ? "var(--th-night-0)" : "var(--th-gold)" }} />}
              </div>
            );
          })}
        </div>
        <div style={{ borderTop: "1px solid var(--th-border)", paddingTop: "var(--space-2)", display: "flex", flexDirection: "column", gap: "5px" }}>
          {upcoming.length === 0 && <span style={{ fontSize: "11px", color: "var(--th-text-4)" }}>{t("ambient.calendar.noEvents")}</span>}
          {upcoming.map((a) => (
            <div key={a.id} style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", fontSize: "11.5px" }}>
              <span style={{ width: "3px", height: "16px", borderRadius: "2px", background: "var(--th-gold)", display: "inline-block" }} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.title}</span>
              <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)", marginInlineStart: "auto" }}>
                {new Intl.DateTimeFormat(lang === "ar" ? "ar" : "en", { month: "short", day: "numeric" }).format(new Date(a.start))}
              </span>
            </div>
          ))}
        </div>
      </div>
    </WidgetShell>
  );
}
