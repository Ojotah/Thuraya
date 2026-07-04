"use client";
import type { InputHTMLAttributes } from "react";

export function Input({
  error = false,
  style,
  ...rest
}: { error?: boolean } & InputHTMLAttributes<HTMLInputElement>): React.ReactElement {
  return (
    <input
      {...rest}
      className="th-focusable"
      style={{
        inlineSize: "100%",
        padding: "var(--space-2) var(--space-3)",
        borderRadius: "var(--radius-sm)",
        background: "var(--th-well)",
        border: `1px solid ${error ? "var(--th-tier3-border)" : "var(--th-border-strong)"}`,
        color: "var(--text-primary)",
        fontFamily: "var(--th-body)",
        fontSize: "var(--text-body-sm)",
        textAlign: "start",
        ...style,
      }}
    />
  );
}
