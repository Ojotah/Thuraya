"use client";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "critical";
export type ButtonSize = "s" | "m" | "l" | "icon";

const PAD: Record<ButtonSize, string> = {
  s: "var(--space-1) var(--space-3)",
  m: "var(--space-2) var(--space-4)",
  l: "var(--space-3) var(--space-5)",
  icon: "0",
};

export function Button({
  variant = "primary",
  size = "m",
  loading = false,
  children,
  style,
  disabled,
  ...rest
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  children?: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>): React.ReactElement {
  const isIcon = size === "icon";
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      data-variant={variant}
      className="th-btn"
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "var(--space-2)",
        minBlockSize: "44px",
        inlineSize: isIcon ? "44px" : undefined,
        padding: PAD[size],
        borderRadius: isIcon ? "var(--radius-full)" : "var(--radius-md)",
        fontFamily: "var(--th-body)",
        fontSize: size === "l" ? "var(--text-body-lg)" : "var(--text-body-sm)",
        fontWeight: "var(--weight-medium)",
        cursor: disabled || loading ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        transition: "transform var(--th-fast) var(--th-expo), box-shadow var(--th-fast) var(--th-expo), background var(--th-fast)",
        ...variantStyle(variant),
        ...style,
      }}
    >
      {loading ? <span className="th-btn-spin" style={{
        inlineSize: "14px", blockSize: "14px", border: "2px solid currentColor",
        borderTopColor: "transparent", borderRadius: "var(--radius-full)",
        display: "inline-block", animation: "th-spin 700ms linear infinite",
      }} /> : null}
      {children}
    </button>
  );
}

function variantStyle(v: ButtonVariant): React.CSSProperties {
  switch (v) {
    case "primary":
      return { background: "var(--gradient-gold)", color: "var(--text-on-gold)", border: "1px solid var(--th-border-gold)" };
    case "secondary":
      return { background: "var(--th-fill-2)", color: "var(--text-primary)", border: "1px solid var(--th-border-strong)" };
    case "ghost":
      return { background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--th-border)" };
    case "danger":
      return { background: "var(--th-tier3-soft)", color: "var(--th-tier3-text)", border: "1px solid var(--th-tier3-border)" };
    case "critical":
      // Tier-4 pulses red even at rest — the escalating-severity cue (components.md §2.3.1).
      return { background: "var(--th-grad-critical)", color: "var(--th-star)", border: "1px solid var(--th-tier4-border-strong)", animation: "th-glowred 1.6s ease-in-out infinite alternate" };
  }
}
