"use client";
// Common ambient-widget chrome (S-43/S-65, terminal-widgets.md §2.3.1): a light header with
// a star glyph + Arabic name + Latin mono annotation, and a cadence/live slot on the far side.
// Every concrete widget (Weather/Clock/... ) wraps its body in this shell.
import type { CSSProperties, ReactNode } from "react";

export function WidgetShell({
  name,
  tag,
  cadence,
  live = false,
  dir,
  children,
  style,
}: {
  name: string;
  tag: string;
  /** Cadence label, e.g. "⟳ 30m". Ignored when `live` is true. */
  cadence?: string;
  /** Shows the mono "● live" badge instead of a cadence label. */
  live?: boolean;
  /** Force a text direction for the body (LTR islands: stocks/calc). */
  dir?: "ltr" | "rtl";
  children: ReactNode;
  style?: CSSProperties;
}): React.ReactElement {
  return (
    <div
      className="th-enter-streak"
      style={{
        borderRadius: "var(--radius-lg)",
        background: "var(--th-glass)",
        backdropFilter: "blur(18px)",
        WebkitBackdropFilter: "blur(18px)",
        border: "1px solid var(--th-glass-border)",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        ...style,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "var(--space-2) var(--space-3)",
          borderBottom: "1px solid var(--th-border)",
          gap: "var(--space-2)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", minWidth: 0 }}>
          <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "12px" }}>✦</span>
          <span style={{ fontSize: "12.5px", fontWeight: 600, color: "var(--text-primary)", whiteSpace: "nowrap" }}>{name}</span>
          <span
            style={{
              fontFamily: "var(--th-mono)",
              fontSize: "9px",
              letterSpacing: ".14em",
              color: "var(--th-text-4)",
              whiteSpace: "nowrap",
            }}
          >
            {tag}
          </span>
        </div>
        {live ? (
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "9px", color: "var(--th-success)", whiteSpace: "nowrap" }}>
            ● live
          </span>
        ) : cadence ? (
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "9px", color: "var(--th-text-4)", whiteSpace: "nowrap" }}>
            {cadence}
          </span>
        ) : null}
      </div>
      <div dir={dir} style={{ flex: 1, minWidth: 0 }}>
        {children}
      </div>
    </div>
  );
}
