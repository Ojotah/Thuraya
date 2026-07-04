"use client";
// GRID view (viewers.md §5.1.3): icon-forward cards, gold hover lift.
import { FILE_ROWS, type FileRow } from "./ListView.tsx";

export default function GridView({
  rows = FILE_ROWS,
  selectedIds,
  onSelect,
}: {
  rows?: FileRow[];
  selectedIds?: Set<string>;
  onSelect?: (id: string) => void;
}): React.ReactElement {
  const isSelected = (r: FileRow) => selectedIds?.has(r.id) ?? r.selected ?? false;

  return (
    <div
      className="th-enter-settle th-file-grid"
      style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "var(--space-3)" }}
    >
      <style>{`
        .th-file-grid .th-grid-tile:hover { transform: translateY(-3px); border-color: var(--th-border-gold); }
      `}</style>
      {rows.map((r) => {
        const sel = isSelected(r);
        return (
          <button
            key={r.id}
            type="button"
            onClick={() => onSelect?.(r.id)}
            className="th-focusable th-grid-tile"
            style={{
              borderRadius: "var(--radius-md)",
              border: `1px solid ${sel ? "var(--th-border-gold)" : "transparent"}`,
              background: sel ? "var(--th-gold-wash-1)" : "var(--th-fill-1)",
              padding: "var(--space-4) var(--space-2)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "var(--space-2)",
              cursor: "pointer",
              font: "inherit",
              transition: "transform var(--th-med) var(--th-expo), border-color var(--th-med)",
            }}
          >
            <span style={{ fontSize: "22px", color: r.iconColor }} aria-hidden>{r.glyph}</span>
            <span style={{ fontSize: "11.5px", textAlign: "center", color: "var(--th-mist)" }}>{r.name}</span>
            <span style={{ fontFamily: "var(--th-mono)", fontSize: "9px", color: "var(--th-text-4)" }}>{r.size}</span>
          </button>
        );
      })}
    </div>
  );
}
