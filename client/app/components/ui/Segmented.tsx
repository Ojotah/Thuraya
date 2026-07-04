"use client";
import type { ReactNode } from "react";

export interface SegOption<T extends string> { value: T; label: ReactNode }

// Segmented control / sky switcher (S-13). Pill track, gold active segment.
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = "m",
}: {
  options: SegOption<T>[];
  value: T;
  onChange: (v: T) => void;
  size?: "s" | "m";
}): React.ReactElement {
  return (
    <div
      role="tablist"
      style={{
        display: "inline-flex",
        gap: "var(--space-1)",
        padding: "var(--space-1)",
        borderRadius: "var(--radius-full)",
        background: "var(--surface-sunken)",
        border: "1px solid var(--th-border)",
      }}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className="th-focusable"
            style={{
              padding: size === "s" ? "var(--space-1) var(--space-3)" : "var(--space-2) var(--space-4)",
              borderRadius: "var(--radius-full)",
              border: "none",
              cursor: "pointer",
              fontFamily: "var(--th-body)",
              fontSize: "var(--text-body-sm)",
              color: active ? "var(--text-on-gold)" : "var(--text-tertiary)",
              background: active ? "var(--gradient-gold)" : "transparent",
              boxShadow: active ? "var(--th-glow-gold)" : "none",
              transition: "all var(--th-med) var(--th-expo)",
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
