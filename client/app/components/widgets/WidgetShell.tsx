"use client";
// Widget shell template (S-43, terminal-widgets.md §2.3.1): shared chrome for every
// visualization-envelope widget — header (✦ + star name + cadence label) + streak-in
// stagger + a value-change breathe hook. Content is a slot; E/L/Err states are handled
// by the caller passing `state` (widgets never invent their own copy for these).
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { Skeleton } from "../ui/index.ts";

export type WidgetState = "ready" | "loading" | "error" | "empty";

export function WidgetShell({
  name,
  annotation,
  cadence,
  state = "ready",
  dashed = false,
  children,
  style,
}: {
  /** Arabic star name shown next to the ✦ glyph. */
  name: string;
  /** Latin mono role tag, e.g. "WEZEN · PLAN / FLOW" — locale-invariant. */
  annotation: string;
  /** Cadence label — "⟳ 5m" (refresh) or "● live" (streamed) or a literal string. */
  cadence?: ReactNode;
  state?: WidgetState;
  /** Dashed gold border variant, used by the annotated widget-shell template itself. */
  dashed?: boolean;
  children?: ReactNode;
  style?: CSSProperties;
}): React.ReactElement {
  const { t } = useI18n();
  const [entered, setEntered] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div
      ref={ref}
      className={entered ? "th-enter-streak" : undefined}
      style={{
        display: "flex",
        flexDirection: "column",
        inlineSize: "100%",
        blockSize: "100%",
        minBlockSize: "280px",
        borderRadius: "var(--radius-lg)",
        background: "var(--th-glass)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        border: `1px solid ${dashed ? "var(--th-border-gold)" : "var(--th-glass-border)"}`,
        borderStyle: dashed ? "dashed" : "solid",
        boxShadow: "var(--shadow-lg)",
        overflow: "hidden",
        opacity: entered ? 1 : 0,
        ...style,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--space-2)",
          padding: "var(--space-3) var(--space-4)",
          borderBlockEnd: `1px solid ${dashed ? "var(--th-border-gold)" : "var(--th-border)"}`,
          borderBlockEndStyle: dashed ? "dashed" : "solid",
        }}
      >
        <span style={{ color: "var(--th-gold)", fontSize: "13px" }}>✦</span>
        <span style={{ fontSize: "13.5px", fontWeight: 600, color: dashed ? "var(--gold-300)" : "var(--text-primary)" }}>{name}</span>
        <span
          style={{
            fontFamily: "var(--th-mono)",
            fontSize: "10px",
            letterSpacing: ".14em",
            color: "var(--th-text-4)",
          }}
        >
          {annotation}
        </span>
        {cadence != null && (
          <span
            style={{
              marginInlineStart: "auto",
              fontFamily: "var(--th-mono)",
              fontSize: "9px",
              color: cadence === t("widgets.live") ? "var(--th-success)" : "var(--th-text-4)",
            }}
          >
            {cadence}
          </span>
        )}
      </div>
      <div className="th-scroll" style={{ flex: 1, minBlockSize: 0, overflowY: "auto", padding: "var(--space-4)" }}>
        {state === "loading" ? (
          <Skeleton lines={4} />
        ) : state === "error" ? (
          <p style={{ fontSize: "var(--text-body-sm)", color: "var(--th-tier3-text)" }}>{t("state.error")}</p>
        ) : state === "empty" ? (
          <p style={{ fontSize: "var(--text-body-sm)", color: "var(--th-text-4)" }}>{t("widgets.empty")}</p>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

/** Value-change breathe: wrap a hero number/value; re-triggers a brief gold breathe on change. */
export function ValueBreathe({ value, children }: { value: string | number; children: ReactNode }): React.ReactElement {
  const [key, setKey] = useState(0);
  const prev = useRef(value);
  useEffect(() => {
    if (prev.current !== value) {
      prev.current = value;
      setKey((k) => k + 1);
    }
  }, [value]);
  return (
    <span key={key} className="th-breathe" style={{ display: "inline-block" }}>
      {children}
    </span>
  );
}

/** Streak-in stagger helper for list items (60ms per index, per S-43). */
export function streakDelay(index: number): CSSProperties {
  return { animationDelay: `${index * 60}ms` };
}
