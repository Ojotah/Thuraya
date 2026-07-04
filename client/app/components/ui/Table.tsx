"use client";
import type { ReactNode } from "react";

// List/table rows (S-15). Header mono, hover fill, focused row gets a gold inline-start edge,
// dormant rows dim to .55.
export function Table({
  headers,
  rows,
}: {
  headers: ReactNode[];
  rows: { cells: ReactNode[]; focused?: boolean; dormant?: boolean; onClick?: () => void }[];
}): React.ReactElement {
  const cols = headers.length;
  return (
    <div role="table" style={{ display: "flex", flexDirection: "column", inlineSize: "100%" }}>
      <div role="row" style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: "var(--space-3)", padding: "var(--space-2) var(--space-3)", fontFamily: "var(--th-mono)", fontSize: "var(--text-overline)", letterSpacing: "var(--tracking-overline)", color: "var(--text-tertiary)", textTransform: "uppercase" }}>
        {headers.map((h, i) => <span key={i}>{h}</span>)}
      </div>
      {rows.map((r, ri) => (
        <div
          role="row"
          key={ri}
          onClick={r.onClick}
          className="th-row"
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${cols}, 1fr)`,
            gap: "var(--space-3)",
            padding: "var(--space-2) var(--space-3)",
            fontSize: "var(--text-body-sm)",
            borderInlineStart: `2px solid ${r.focused ? "var(--th-gold)" : "transparent"}`,
            background: r.focused ? "var(--th-gold-wash-1)" : "transparent",
            opacity: r.dormant ? 0.55 : 1,
            borderRadius: "var(--radius-xs)",
            cursor: r.onClick ? "pointer" : "default",
          }}
        >
          {r.cells.map((c, ci) => <span key={ci}>{c}</span>)}
        </div>
      ))}
    </div>
  );
}
