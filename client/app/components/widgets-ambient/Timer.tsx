"use client";
// Timer / stopwatch (live) — الظليم / THEEMIN · TIMER (terminal-widgets.md §2.3.5). A real
// 100ms-tick stopwatch with start/stop/reset; the Fajr alarm row is static sample data.
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { WidgetShell } from "./WidgetShell.tsx";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function Timer(): React.ReactElement {
  const { t, num } = useI18n();
  const [running, setRunning] = useState(false);
  const [ms, setMs] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (running) {
      timerRef.current = setInterval(() => setMs((v) => v + 100), 100);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [running]);

  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  const tenths = Math.floor((ms % 1000) / 100);
  const swText = num(`${pad2(min)}:${pad2(sec)}.${tenths}`);

  return (
    <WidgetShell name={t("ambient.timer.title")} tag={t("ambient.timer.tag")} cadence="⏱ · ⏲ · ⏰">
      <div style={{ padding: "var(--space-3)", display: "flex", flexDirection: "column", gap: "var(--space-2)", alignItems: "center" }}>
        <div
          style={{
            fontFamily: "var(--th-mono)",
            fontSize: "30px",
            fontWeight: 700,
            color: running ? "var(--th-gold-hi)" : "var(--th-mist)",
          }}
        >
          {swText}
        </div>
        <div style={{ display: "flex", gap: "var(--space-2)" }}>
          <button
            className="th-focusable"
            onClick={() => setRunning((r) => !r)}
            style={{
              fontSize: "12px",
              fontWeight: 600,
              padding: "var(--space-1) var(--space-4)",
              borderRadius: "var(--radius-full)",
              border: "none",
              background: "var(--gradient-gold)",
              color: "var(--text-on-gold)",
              cursor: "pointer",
            }}
          >
            {running ? t("ambient.timer.stop") : t("ambient.timer.start")}
          </button>
          <button
            className="th-focusable"
            onClick={() => {
              setRunning(false);
              setMs(0);
            }}
            style={{
              fontSize: "12px",
              padding: "var(--space-1) var(--space-3)",
              borderRadius: "var(--radius-full)",
              border: "1px solid var(--th-border-strong)",
              background: "transparent",
              color: "var(--th-text-3)",
              cursor: "pointer",
            }}
          >
            {t("ambient.timer.reset")}
          </button>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "var(--space-2)",
            borderTop: "1px solid var(--th-border)",
            paddingTop: "var(--space-2)",
            width: "100%",
            justifyContent: "center",
            fontSize: "11px",
            color: "var(--th-text-4)",
          }}
        >
          <span>{t("ambient.timer.alarm")}</span>
          <span style={{ color: "var(--th-success)" }}>{t("ambient.timer.alarmOn")}</span>
        </div>
      </div>
    </WidgetShell>
  );
}
