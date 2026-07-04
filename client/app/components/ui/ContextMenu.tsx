"use client";
import type { ReactNode } from "react";

export interface MenuItem { label: ReactNode; onClick?: () => void; destructive?: boolean; icon?: ReactNode }

// Glass-deep context menu (S-15). A destructive item reads in tier-3 red.
export function ContextMenu({ items }: { items: MenuItem[] }): React.ReactElement {
  return (
    <div
      role="menu"
      className="th-enter-settle"
      style={{
        display: "flex",
        flexDirection: "column",
        minInlineSize: "12rem",
        padding: "var(--space-1)",
        borderRadius: "var(--radius-md)",
        background: "var(--th-glass-deep)",
        backdropFilter: "blur(var(--glass-blur))",
        border: "1px solid var(--th-border-strong)",
        boxShadow: "var(--shadow-lg)",
      }}
    >
      {items.map((it, i) => (
        <button
          key={i}
          role="menuitem"
          onClick={it.onClick}
          className="th-interactive th-focusable"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "var(--space-2)",
            padding: "var(--space-2) var(--space-3)",
            border: "none",
            background: "transparent",
            borderRadius: "var(--radius-xs)",
            cursor: "pointer",
            textAlign: "start",
            fontSize: "var(--text-body-sm)",
            color: it.destructive ? "var(--th-tier3-text)" : "var(--text-secondary)",
          }}
        >
          {it.icon}
          {it.label}
        </button>
      ))}
    </div>
  );
}
