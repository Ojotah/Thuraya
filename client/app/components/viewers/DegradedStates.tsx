"use client";
// Viewer degraded states (S-60, viewers.md §4.16): LOADING / UNSUPPORTED / CORRUPTED.
import { useI18n } from "../../../src/i18n/index.tsx";
import { Pleiades } from "../../../src/lib/sky/react.tsx";
import { Icon } from "../ui/index.ts";

function Card({ children, danger = false }: { children: React.ReactNode; danger?: boolean }): React.ReactElement {
  return (
    <div
      style={{
        borderRadius: "var(--radius-lg)",
        background: "var(--th-glass)",
        padding: "var(--space-4)",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
        alignItems: "center",
        textAlign: "center",
        border: danger ? "1px solid rgba(239,68,68,.4)" : "1px solid var(--th-border)",
        boxShadow: danger ? "var(--th-glow-red)" : "none",
      }}
    >
      {children}
    </div>
  );
}

export function LoadingState(): React.ReactElement {
  const { t } = useI18n();
  return (
    <Card>
      <span style={{ width: "40px", height: "34px", display: "inline-block" }}>
        <Pleiades state="thinking" scale={1.2} />
      </span>
      <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>{t("viewers.loading")}</span>
      <div style={{ width: "100%", height: "4px", borderRadius: "999px", background: "var(--th-fill-3)", overflow: "hidden" }}>
        <div
          style={{
            height: "100%",
            background: "linear-gradient(90deg, transparent, rgba(212,161,58,.6), transparent)",
            backgroundSize: "200% 100%",
            animation: "th-shimmer 1.6s linear infinite",
          }}
        />
      </div>
      <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", letterSpacing: ".14em", color: "var(--th-text-4)" }}>
        LOADING
      </span>
    </Card>
  );
}

export function UnsupportedState(): React.ReactElement {
  const { t } = useI18n();
  return (
    <Card>
      <div
        style={{
          width: "40px",
          height: "40px",
          borderRadius: "999px",
          border: "1px solid var(--th-border-strong)",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--th-text-4)",
        }}
      >
        <Icon name="file-x" size={17} />
      </div>
      <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--th-text-3)" }}>{t("viewers.unsupported")}</span>
      <span style={{ fontSize: "11.5px", color: "var(--th-text-4)", lineHeight: 1.6 }}>{t("viewers.unsupportedBody")}</span>
      <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", letterSpacing: ".14em", color: "var(--th-text-4)" }}>
        UNSUPPORTED
      </span>
    </Card>
  );
}

export function CorruptedState(): React.ReactElement {
  const { t } = useI18n();
  return (
    <Card danger>
      <span style={{ width: "40px", height: "34px", display: "inline-block" }}>
        <Pleiades state="error" scale={1.2} />
      </span>
      <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--th-tier3-text)" }}>{t("viewers.corrupted")}</span>
      <span style={{ fontSize: "11.5px", color: "var(--th-text-4)" }}>{t("viewers.corruptedBody")}</span>
      <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", letterSpacing: ".14em", color: "var(--th-tier3-text)" }}>
        CORRUPTED
      </span>
    </Card>
  );
}
