"use client";
// plan_flow widget (S-44, terminal-widgets.md §2.2.3 WEZEN card): step timeline —
// done ✓ gold node / running breathing node + ETA / pending dashed Arabic-Indic node /
// failed (derived from step.status === "failed"). Pure render of `data` — zero model markup.
import { useI18n } from "../../../src/i18n/index.tsx";
import { WidgetShell, streakDelay, type WidgetState } from "./WidgetShell.tsx";

export interface PlanFlowStep {
  title: string;
  status: "done" | "running" | "pending" | "failed";
  meta?: string;
  etaSeconds?: number | null;
}

export interface PlanFlowData {
  steps: PlanFlowStep[];
}

export function PlanFlow({
  data,
  stream,
  name = "الوزن",
  annotation = "WEZEN · PLAN / FLOW",
  state = "ready",
}: {
  data: PlanFlowData;
  /** Channel id for live step updates. Unwired in P5 — P6 wires this. */
  stream?: string | null;
  name?: string;
  annotation?: string;
  state?: WidgetState;
}): React.ReactElement {
  const { t, num } = useI18n();
  const steps = data.steps ?? [];

  return (
    <WidgetShell name={name} annotation={annotation} state={steps.length === 0 ? "empty" : state}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        {steps.map((step, i) => {
          const isLast = i === steps.length - 1;
          const nodeCommon: React.CSSProperties = {
            inlineSize: 22,
            blockSize: 22,
            borderRadius: "var(--radius-full)",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "11px",
            flexShrink: 0,
          };
          return (
            <div key={i} className="th-enter-streak" style={{ display: "flex", gap: "var(--space-3)", alignItems: "flex-start", ...streakDelay(i) }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                {step.status === "done" && (
                  <span style={{ ...nodeCommon, background: "var(--gradient-gold)", color: "var(--text-on-gold)" }}>✓</span>
                )}
                {step.status === "running" && (
                  <span
                    className="th-breathe"
                    style={{
                      ...nodeCommon,
                      border: "1px solid var(--th-gold)",
                      background: "var(--th-gold-wash-3)",
                      color: "var(--th-gold-hi)",
                      fontSize: "10px",
                      boxShadow: "var(--th-glow-gold)",
                    }}
                  >
                    ●
                  </span>
                )}
                {step.status === "pending" && (
                  <span
                    style={{
                      ...nodeCommon,
                      border: "1px dashed var(--th-border-strong)",
                      color: "var(--th-text-4)",
                      fontSize: "10px",
                    }}
                  >
                    {num(i + 1)}
                  </span>
                )}
                {step.status === "failed" && (
                  <span style={{ ...nodeCommon, background: "var(--th-grad-destructive, var(--th-tier3-soft))", color: "var(--th-tier3-text)", border: "1px solid var(--th-tier3-border)" }}>
                    ✕
                  </span>
                )}
                {!isLast && (
                  <span
                    style={{
                      inlineSize: 1,
                      blockSize: 26,
                      background: step.status === "done" ? "var(--th-gold-wash-4)" : "var(--th-border-strong)",
                    }}
                  />
                )}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 1, paddingBlockStart: 1, paddingBlockEnd: "var(--space-3)" }}>
                <span
                  style={{
                    fontSize: "13px",
                    fontWeight: step.status === "pending" ? 400 : 600,
                    color:
                      step.status === "running" ? "var(--text-gold)" :
                      step.status === "pending" ? "var(--th-text-3)" :
                      step.status === "failed" ? "var(--th-tier3-text)" : "var(--text-primary)",
                  }}
                >
                  {step.title}
                </span>
                <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>
                  {step.status === "running" && step.etaSeconds != null
                    ? `ETA ~${num(step.etaSeconds, true)}s`
                    : step.meta ?? t(`widgets.step_${step.status}`)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      {/* P6 wires `stream` for live step updates over StreamEvent channels. */}
      {stream ? null : null}
    </WidgetShell>
  );
}
