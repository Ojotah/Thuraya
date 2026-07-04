"use client";
import type { ReactNode } from "react";

export interface TabItem { id: string; label: ReactNode }

// Underline tabs (S-13). Active tab gets a gold inline-end… actually a bottom gold rule.
export function Tabs({
  tabs,
  active,
  onChange,
}: {
  tabs: TabItem[];
  active: string;
  onChange: (id: string) => void;
}): React.ReactElement {
  return (
    <div role="tablist" style={{ display: "flex", gap: "var(--space-4)", borderBlockEnd: "1px solid var(--th-border)" }}>
      {tabs.map((tb) => {
        const on = tb.id === active;
        return (
          <button
            key={tb.id}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(tb.id)}
            className="th-focusable"
            style={{
              padding: "var(--space-2) 0",
              border: "none",
              background: "transparent",
              cursor: "pointer",
              fontFamily: "var(--th-body)",
              fontSize: "var(--text-body-sm)",
              color: on ? "var(--th-gold-hi)" : "var(--text-tertiary)",
              borderBlockEnd: `2px solid ${on ? "var(--th-gold)" : "transparent"}`,
              marginBlockEnd: "-1px",
              transition: "color var(--th-fast)",
            }}
          >
            {tb.label}
          </button>
        );
      })}
    </div>
  );
}
