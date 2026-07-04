"use client";
// Glass-deep dropdown (S-13). Native <select> under the hood for reliability/a11y, themed.
import type { SelectHTMLAttributes } from "react";
import { Icon } from "./icons.tsx";

export interface SelectOption { value: string; label: string }

export function Select({
  options,
  style,
  ...rest
}: { options: SelectOption[] } & SelectHTMLAttributes<HTMLSelectElement>): React.ReactElement {
  return (
    <div style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
      <select
        {...rest}
        className="th-focusable"
        style={{
          appearance: "none",
          WebkitAppearance: "none",
          padding: "var(--space-2) var(--space-8) var(--space-2) var(--space-3)",
          borderRadius: "var(--radius-sm)",
          background: "var(--th-glass-deep)",
          border: "1px solid var(--th-border-strong)",
          color: "var(--text-primary)",
          fontFamily: "var(--th-body)",
          fontSize: "var(--text-body-sm)",
          cursor: "pointer",
          ...style,
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} style={{ background: "var(--th-night-2)", color: "var(--text-primary)" }}>
            {o.label}
          </option>
        ))}
      </select>
      <Icon name="chevron-down" size={16} style={{ position: "absolute", insetInlineEnd: "var(--space-2)", pointerEvents: "none", color: "var(--text-tertiary)" }} />
    </div>
  );
}
