"use client";
// Reusable radial meter (S-23 undo ring r=12 c≈75.4; S-26 budget ring r=22 c≈138.2).
// Physical SVG coords (artwork does not flip in RTL). Progress 0..1.
import type { ReactNode } from "react";

export function CountdownRing({
  progress,
  r = 12,
  size,
  stroke = "var(--th-gold)",
  track = "var(--th-track)",
  width = 2,
  children,
}: {
  progress: number;
  r?: number;
  size?: number;
  stroke?: string;
  track?: string;
  width?: number;
  children?: ReactNode;
}): React.ReactElement {
  const box = size ?? (r + width) * 2 + 6;
  const c = 2 * Math.PI * r;
  const dash = Math.max(0, Math.min(1, progress)) * c;
  const cx = box / 2;
  return (
    <span style={{ position: "relative", display: "inline-flex", inlineSize: box, blockSize: box }}>
      <svg width={box} height={box} viewBox={`0 0 ${box} ${box}`} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={cx} cy={cx} r={r} fill="none" stroke={track} strokeWidth={width} />
        <circle
          cx={cx}
          cy={cx}
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth={width}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
          style={{ transition: "stroke-dasharray 1s linear" }}
        />
      </svg>
      {children != null && (
        <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontFamily: "var(--th-mono)", fontSize: "var(--text-caption)" }}>
          {children}
        </span>
      )}
    </span>
  );
}
