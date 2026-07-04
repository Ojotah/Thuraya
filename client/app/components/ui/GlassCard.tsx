"use client";
// Glass star-frame surface. The base chrome for panes and dialogs. Fidelity/HC variants
// are handled by the global [data-fidelity]/[data-contrast] rules in globals.css + here.
import type { CSSProperties, ReactNode } from "react";

export function GlassCard({
  children,
  deep = false,
  glow,
  className,
  style,
  as: Tag = "div",
  onClick,
  title,
}: {
  children: ReactNode;
  deep?: boolean;
  glow?: "gold" | "red" | "crit" | "none";
  className?: string;
  style?: CSSProperties;
  as?: keyof React.JSX.IntrinsicElements;
  onClick?: () => void;
  title?: string;
}): React.ReactElement {
  const glowShadow =
    glow === "gold" ? "var(--th-glow-gold)"
    : glow === "red" ? "var(--th-glow-red)"
    : glow === "crit" ? "var(--th-glow-crit)"
    : "var(--shadow-lg)";
  return (
    <Tag
      className={className}
      onClick={onClick}
      title={title}
      style={{
        background: deep ? "var(--th-glass-deep)" : "var(--th-glass)",
        backdropFilter: "blur(var(--glass-blur))",
        WebkitBackdropFilter: "blur(var(--glass-blur))",
        border: "1px solid var(--th-glass-border)",
        borderRadius: "var(--radius-lg)",
        boxShadow: glowShadow,
        overflow: "hidden",
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}
