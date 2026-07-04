"use client";
import { useState, type ReactNode } from "react";

// Glass-deep tooltip with an arrow (S-16). Hover/focus reveals it above the trigger.
export function Tooltip({ label, children }: { label: string; children: ReactNode }): React.ReactElement {
  const [show, setShow] = useState(false);
  return (
    <span
      style={{ position: "relative", display: "inline-flex", cursor: "help" }}
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
      onFocus={() => setShow(true)}
      onBlur={() => setShow(false)}
    >
      {children}
      {show && (
        <span
          role="tooltip"
          style={{
            position: "absolute",
            insetBlockEnd: "calc(100% + 8px)",
            insetInlineStart: "50%",
            transform: "translateX(-50%)",
            whiteSpace: "nowrap",
            padding: "var(--space-1) var(--space-3)",
            borderRadius: "var(--radius-sm)",
            background: "var(--th-glass-deep)",
            backdropFilter: "blur(var(--glass-blur))",
            border: "1px solid var(--th-border-strong)",
            color: "var(--text-secondary)",
            fontSize: "var(--text-caption)",
            boxShadow: "var(--shadow-md)",
            zIndex: 90,
            pointerEvents: "none",
          }}
        >
          {label}
        </span>
      )}
    </span>
  );
}
