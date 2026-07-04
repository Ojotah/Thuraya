"use client";
import type { InputHTMLAttributes } from "react";
import { Icon } from "./icons.tsx";

// Search pill with a leading magnifier and an optional ⌘K hint (S-11).
export function SearchPill({
  hint,
  style,
  ...rest
}: { hint?: string } & InputHTMLAttributes<HTMLInputElement>): React.ReactElement {
  return (
    <div
      className="th-focusable"
      style={{
        display: "flex",
        alignItems: "center",
        gap: "var(--space-2)",
        padding: "var(--space-2) var(--space-3)",
        borderRadius: "var(--radius-full)",
        background: "var(--th-well)",
        border: "1px solid var(--th-border-strong)",
        ...style,
      }}
    >
      <Icon name="search" size={16} style={{ color: "var(--text-tertiary)", flexShrink: 0 }} />
      <input
        {...rest}
        style={{
          flex: 1,
          minInlineSize: 0,
          background: "transparent",
          border: "none",
          outline: "none",
          color: "var(--text-primary)",
          fontFamily: "var(--th-body)",
          fontSize: "var(--text-body-sm)",
          textAlign: "start",
        }}
      />
      {hint && (
        <kbd style={{ fontFamily: "var(--th-mono)", fontSize: "var(--text-overline)", color: "var(--text-faint)", border: "1px solid var(--th-border)", borderRadius: "var(--radius-xs)", padding: "0 var(--space-1)" }}>
          {hint}
        </kbd>
      )}
    </div>
  );
}
