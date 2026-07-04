"use client";
// progress widget (S-45, web-control.md install stage 4 pattern): %, ETA, gold bar
// (400ms ease), an LTR log line, success streak banner. States: running/done/error/indeterminate.
import { useI18n } from "../../../src/i18n/index.tsx";
import { WidgetShell, ValueBreathe, type WidgetState } from "./WidgetShell.tsx";

export interface ProgressData {
  status: "running" | "done" | "error" | "indeterminate";
  percent?: number | null;
  etaSeconds?: number | null;
  logLine?: string;
  doneMessage?: string;
}

export function Progress({
  data,
  stream,
  name = "التثبيت",
  annotation = "PROGRESS",
  state = "ready",
}: {
  data: ProgressData;
  stream?: string | null;
  name?: string;
  annotation?: string;
  state?: WidgetState;
}): React.ReactElement {
  const { t, num } = useI18n();
  const pct = Math.max(0, Math.min(100, data.percent ?? 0));

  return (
    <WidgetShell name={name} annotation={annotation} state={state} cadence={stream ? t("widgets.live") : undefined}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
        {data.status !== "indeterminate" ? (
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
            <span style={{ fontSize: "12.5px", color: "var(--text-primary)" }}>
              {data.status === "done" ? t("widgets.step_done") : t("widgets.step_running")}
            </span>
            <span style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", color: "var(--th-text-4)" }}>
              <ValueBreathe value={pct}>{num(pct)}٪</ValueBreathe>
              {data.etaSeconds != null && data.status === "running" ? ` · ~${num(data.etaSeconds, true)}s` : ""}
            </span>
          </div>
        ) : (
          <span style={{ fontSize: "12.5px", color: "var(--th-text-3)" }}>{t("loader.working")}</span>
        )}

        <div
          style={{
            blockSize: 6,
            borderRadius: "var(--radius-full)",
            background: "var(--th-track)",
            overflow: "hidden",
          }}
        >
          <div
            className={data.status === "indeterminate" ? "th-shimmer" : undefined}
            style={{
              blockSize: "100%",
              borderRadius: "var(--radius-full)",
              background: data.status === "error" ? "var(--th-grad-destructive)" : "var(--gradient-gold)",
              inlineSize: data.status === "indeterminate" ? "40%" : `${pct}%`,
              transition: "inline-size 400ms var(--th-expo)",
            }}
          />
        </div>

        {data.logLine && (
          <div
            dir="ltr"
            style={{
              fontFamily: "var(--th-mono)",
              fontSize: "10.5px",
              color: "var(--th-text-4)",
              background: "var(--th-scrim-1)",
              borderRadius: "var(--radius-sm)",
              padding: "var(--space-2) var(--space-3)",
              overflowX: "auto",
              whiteSpace: "nowrap",
            }}
          >
            {data.logLine}
          </div>
        )}

        {data.status === "done" && (
          <div
            className="th-enter-streak"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--space-2)",
              padding: "var(--space-2) var(--space-3)",
              borderRadius: "var(--radius-md)",
              background: "var(--th-success-soft)",
              border: "1px solid var(--th-success-border)",
            }}
          >
            <span style={{ color: "var(--th-success-hi)" }}>✓</span>
            <span style={{ fontSize: "12px", color: "var(--text-primary)" }}>{data.doneMessage ?? t("widgets.step_done")}</span>
          </div>
        )}

        {data.status === "error" && (
          <p style={{ fontSize: "12px", color: "var(--th-tier3-text)" }}>{t("state.error")}</p>
        )}
      </div>
      {/* P6 wires `stream` for live percent/log updates over StreamEvent channels. */}
    </WidgetShell>
  );
}
