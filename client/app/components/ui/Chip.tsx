"use client";
import type { ReactNode } from "react";

// Generic pill / star-chip / status-badge (S-14). `focused` gives the gold-glow active look.
export function Chip({
  children,
  focused = false,
  tone = "neutral",
  onClick,
  title,
}: {
  children: ReactNode;
  focused?: boolean;
  tone?: "neutral" | "gold" | "success" | "danger" | "info";
  onClick?: () => void;
  title?: string;
}): React.ReactElement {
  const toneColor =
    tone === "gold" ? "var(--th-gold-mid)"
    : tone === "success" ? "var(--th-success-hi)"
    : tone === "danger" ? "var(--th-tier3-text)"
    : tone === "info" ? "var(--th-info-hi)"
    : "var(--text-tertiary)";
  const Tag = onClick ? "button" : "span";
  return (
    <Tag
      onClick={onClick}
      title={title}
      className={onClick ? "th-focusable" : undefined}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "var(--space-1)",
        padding: "var(--space-1) var(--space-3)",
        borderRadius: "var(--radius-full)",
        fontSize: "var(--text-caption)",
        fontFamily: "var(--th-body)",
        color: focused ? "var(--th-gold-hi)" : toneColor,
        background: focused ? "var(--th-gold-wash-2)" : "var(--th-glass-chip)",
        border: `1px solid ${focused ? "var(--th-border-gold)" : "var(--th-border)"}`,
        boxShadow: focused ? "var(--th-glow-gold)" : "none",
        cursor: onClick ? "pointer" : "default",
        transition: "all var(--th-fast) var(--th-expo)",
      }}
    >
      {children}
    </Tag>
  );
}
