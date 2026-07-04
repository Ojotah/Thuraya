"use client";
// Services & logs panel (S-70, web-control.md §2.3 SERVICES + LOGS card): healthy/failing
// service rows (restart / stop·T3 / diagnose) + an LTR log console with INFO/WARN/ERROR
// colors. Design-static — buttons only toggle local row state.
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { GlassCard, Button, TierBadge } from "../ui/index.ts";

type SvcState = "healthy" | "restarting" | "stopped" | "failing" | "diagnosing";

interface Row {
  key: string;
  nameKey: string;
  metaKey: string;
  kind: "restart" | "stop" | "diagnose";
}

const ROWS: Row[] = [
  { key: "web", nameKey: "control.svcWeb", metaKey: "control.svcWebMeta", kind: "restart" },
  { key: "db", nameKey: "control.svcDb", metaKey: "control.svcDbMeta", kind: "stop" },
  { key: "sync", nameKey: "control.svcSync", metaKey: "control.svcSyncMeta", kind: "diagnose" },
];

const LOG_LINES: { key: string; level: "INFO" | "WARN" | "ERROR" }[] = [
  { key: "control.logLine1", level: "INFO" },
  { key: "control.logLine2", level: "WARN" },
  { key: "control.logLine3", level: "ERROR" },
  { key: "control.logLine4", level: "INFO" },
];

const LEVEL_COLOR: Record<string, string> = {
  INFO: "var(--th-success)",
  WARN: "var(--th-gold-mid)",
  ERROR: "var(--th-tier3-text)",
};

export function ServicesLogs(): React.ReactElement {
  const { t } = useI18n();
  const [states, setStates] = useState<Record<string, SvcState>>({ web: "healthy", db: "healthy", sync: "failing" });

  function act(rowKey: string, kind: Row["kind"]) {
    if (kind === "restart") {
      setStates((s) => ({ ...s, [rowKey]: "restarting" }));
      window.setTimeout(() => setStates((s) => ({ ...s, [rowKey]: "healthy" })), 900);
    } else if (kind === "stop") {
      setStates((s) => ({ ...s, [rowKey]: s[rowKey] === "stopped" ? "healthy" : "stopped" }));
    } else {
      setStates((s) => ({ ...s, [rowKey]: "diagnosing" }));
      window.setTimeout(() => setStates((s) => ({ ...s, [rowKey]: "failing" })), 1200);
    }
  }

  return (
    <GlassCard>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "9px",
          padding: "11px var(--space-4)",
          borderBlockEnd: "1px solid var(--th-border)",
        }}
      >
        <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "13px" }}>✦</span>
        <span style={{ fontSize: "13.5px", fontWeight: 600 }}>{t("control.servicesTitle")}</span>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: ".14em", color: "var(--th-text-4)" }}>
          {t("control.servicesTag")}
        </span>
      </div>

      <div style={{ padding: "10px var(--space-4)", display: "flex", flexDirection: "column", gap: "2px" }}>
        {ROWS.map((row, i) => {
          const state = states[row.key];
          const failing = state === "failing";
          const dotColor = failing ? "var(--th-tier3-text)" : "var(--th-success)";
          return (
            <div
              key={row.key}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "var(--space-3)",
                padding: "8px 4px",
                borderBlockEnd: i < ROWS.length - 1 ? "1px solid var(--th-border)" : "none",
                fontSize: "12.5px",
              }}
            >
              <span
                aria-hidden
                style={{
                  width: "7px",
                  height: "7px",
                  borderRadius: "var(--radius-full)",
                  background: dotColor,
                  boxShadow: failing ? "0 0 6px rgba(239,68,68,.7)" : "0 0 6px rgba(34,197,94,.7)",
                  animation: failing ? "th-breathe 1s ease-in-out infinite alternate" : undefined,
                  flexShrink: 0,
                }}
              />
              <span style={{ color: failing ? "var(--th-tier3-text-soft)" : "var(--text-primary)" }}>
                {t(row.nameKey)}
              </span>
              <span dir="ltr" style={{ marginInlineStart: "auto", fontFamily: "var(--th-mono)", fontSize: "9.5px", color: "var(--th-text-4)" }}>
                {t(row.metaKey)}
              </span>
              {row.kind === "restart" && (
                <Button variant="ghost" size="s" onClick={() => act(row.key, "restart")}>
                  {state === "restarting" ? "…" : t("control.svcRestart")}
                </Button>
              )}
              {row.kind === "stop" && (
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <Button variant="ghost" size="s" onClick={() => act(row.key, "stop")}>
                    {state === "stopped" ? t("control.svcRestart") : t("control.svcStop")}
                  </Button>
                  <TierBadge tier="destructive" />
                </span>
              )}
              {row.kind === "diagnose" && (
                <Button variant="secondary" size="s" onClick={() => act(row.key, "diagnose")}>
                  {state === "diagnosing" ? "…" : t("control.svcDiagnose")}
                </Button>
              )}
            </div>
          );
        })}

        <div
          dir="ltr"
          className="th-scroll"
          style={{
            marginTop: "var(--space-2)",
            height: "74px",
            overflowY: "auto",
            borderRadius: "var(--radius-sm)",
            background: "var(--th-code-bg)",
            border: "1px solid var(--th-border)",
            padding: "8px 12px",
            fontFamily: "var(--th-mono)",
            fontSize: "9.5px",
            lineHeight: 1.9,
            textAlign: "left",
            color: "var(--th-code-plain)",
          }}
        >
          {LOG_LINES.map((line) => {
            const text = t(line.key);
            const idx = text.indexOf(line.level);
            return (
              <div key={line.key}>
                {idx === -1 ? (
                  text
                ) : (
                  <>
                    {text.slice(0, idx)}
                    <span style={{ color: LEVEL_COLOR[line.level] }}>{line.level}</span>
                    {text.slice(idx + line.level.length)}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </GlassCard>
  );
}
