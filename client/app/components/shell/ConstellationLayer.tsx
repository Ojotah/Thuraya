"use client";
// Constellation lines (S-31): dashed gold lines joining related star centers, live-following
// during drag, brightening while a linked star is dragged or the assistant is acting. Renders
// only when BOTH endpoints of a link are currently open (living-sky.md §3, script :298).
import type { CSSProperties } from "react";

export interface StarPoint {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  open: boolean;
}

export function ConstellationLayer({
  stars,
  links,
  activeId,
  acting,
  frameW,
  frameH,
  style,
}: {
  stars: StarPoint[];
  links: ReadonlyArray<readonly [string, string]>;
  /** The star id currently being dragged, if any — brightens its lines. */
  activeId: string | null;
  /** True while the assistant is "acting" — brightens every visible line. */
  acting?: boolean;
  frameW: number;
  frameH: number;
  style?: CSSProperties;
}): React.ReactElement {
  const byId = new Map(stars.map((s) => [s.id, s]));

  return (
    <svg
      viewBox={`0 0 ${frameW} ${frameH}`}
      preserveAspectRatio="none"
      style={{ position: "absolute", inset: 0, inlineSize: "100%", blockSize: "100%", pointerEvents: "none", ...style }}
      aria-hidden="true"
    >
      {links.map(([a, b], i) => {
        const sa = byId.get(a);
        const sb = byId.get(b);
        if (!sa || !sb || !sa.open || !sb.open) return null;
        const cx1 = sa.x + sa.w / 2;
        const cy1 = sa.y + sa.h / 2;
        const cx2 = sb.x + sb.w / 2;
        const cy2 = sb.y + sb.h / 2;
        const bright = acting || activeId === a || activeId === b;
        return (
          <line
            key={`${a}-${b}-${i}`}
            x1={cx1}
            y1={cy1}
            x2={cx2}
            y2={cy2}
            stroke={bright ? "var(--th-drag-border)" : "var(--th-gold-border-soft)"}
            strokeWidth={1}
            strokeDasharray="3 7"
            style={{ animation: "th-dash 3.4s linear infinite" }}
          />
        );
      })}
    </svg>
  );
}
