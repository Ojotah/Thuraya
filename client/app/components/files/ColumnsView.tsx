"use client";
// COLUMNS (Miller) view (viewers.md §5.1.3): folder col → file col → preview col.
import { useI18n } from "../../../src/i18n/index.tsx";

const FOLDERS = [
  { id: "reports", label: "التقارير ›" },
  { id: "thuraya", label: "الثريّا ›", selected: true },
  { id: "media", label: "الوسائط ›" },
];

const FILES = [
  { id: "q2-report", label: "تقرير-الربع-الثاني.pdf", selected: true },
  { id: "sky-engine", label: "sky_engine.py" },
  { id: "sunset", label: "غروب.heic" },
];

export default function ColumnsView(): React.ReactElement {
  const { t } = useI18n();
  const colStyle: React.CSSProperties = {
    borderInlineEnd: "1px solid var(--th-border)",
    padding: "var(--space-2)",
  };
  const rowStyle = (selected?: boolean): React.CSSProperties => ({
    padding: "var(--space-2) var(--space-3)",
    borderRadius: "var(--radius-xs)",
    background: selected ? "var(--th-gold-wash-2)" : "transparent",
    color: selected ? "var(--text-primary)" : "var(--text-tertiary)",
    cursor: "pointer",
  });

  return (
    <div
      className="th-enter-settle"
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr 1fr",
        gap: 0,
        border: "1px solid var(--th-border)",
        borderRadius: "var(--radius-md)",
        overflow: "hidden",
        fontSize: "12.5px",
      }}
    >
      <div style={colStyle}>
        {FOLDERS.map((f) => (
          <div key={f.id} style={rowStyle(f.selected)}>{f.label}</div>
        ))}
      </div>
      <div style={colStyle}>
        {FILES.map((f) => (
          <div key={f.id} style={rowStyle(f.selected)}>{f.label}</div>
        ))}
      </div>
      <div style={{ padding: "var(--space-3)", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: "var(--space-2)" }}>
        <span style={{ inlineSize: "40px", blockSize: "52px", borderRadius: "var(--radius-xs)", background: "var(--th-paper-1)" }} />
        <span style={{ fontSize: "11.5px" }}>تقرير-الربع-الثاني.pdf</span>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "9px", color: "var(--th-text-4)" }}>
          2.4MB · {t("viewers.page") === "صفحة" ? "١٢ صفحة" : "12 pages"}
        </span>
      </div>
    </div>
  );
}
