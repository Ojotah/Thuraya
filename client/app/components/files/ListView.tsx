"use client";
// LIST view (viewers.md §5.1.3): header row + data rows, multi-select gold rows.
import { useI18n } from "../../../src/i18n/index.tsx";

export interface FileRow {
  id: string;
  name: string;
  glyph: string;
  iconColor: string;
  size: string;
  date: string;
  selected?: boolean;
}

export const FILE_ROWS: FileRow[] = [
  { id: "reports", name: "التقارير", glyph: "▸", iconColor: "var(--th-gold)", size: "—", date: "أمس" },
  { id: "q2-report", name: "تقرير-الربع-الثاني.pdf", glyph: "▤", iconColor: "var(--th-tier3-text)", size: "2.4MB", date: "أمس ١٤:٠٢", selected: true },
  { id: "sunset", name: "غروب.heic", glyph: "◨", iconColor: "var(--th-code-type)", size: "4.2MB", date: "الأحد", selected: true },
  { id: "sky-engine", name: "sky_engine.py", glyph: "‹›", iconColor: "var(--th-success-hi)", size: "18KB", date: "اليوم ٠٩:١٥" },
  { id: "product-demo", name: "عرض-المنتج.pptx", glyph: "▦", iconColor: "var(--th-gold-mid)", size: "86MB", date: "الخميس" },
];

export default function ListView({
  rows = FILE_ROWS,
  selectedIds,
  onSelect,
}: {
  rows?: FileRow[];
  selectedIds?: Set<string>;
  onSelect?: (id: string) => void;
}): React.ReactElement {
  const { t } = useI18n();
  const isSelected = (r: FileRow) => selectedIds?.has(r.id) ?? r.selected ?? false;

  return (
    <div className="th-enter-settle" style={{ display: "flex", flexDirection: "column" }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 90px 110px",
          gap: "var(--space-3)",
          padding: "var(--space-2) var(--space-3)",
          fontFamily: "var(--th-mono)",
          fontSize: "9.5px",
          letterSpacing: "var(--tracking-overline)",
          color: "var(--th-text-4)",
        }}
      >
        <span>{t("files.name")}</span>
        <span>{t("files.size")}</span>
        <span>{t("files.modified")}</span>
      </div>
      {rows.map((r) => {
        const sel = isSelected(r);
        return (
          <div
            key={r.id}
            role="row"
            tabIndex={0}
            onClick={() => onSelect?.(r.id)}
            className="th-focusable th-interactive"
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 90px 110px",
              gap: "var(--space-3)",
              padding: "var(--space-2) var(--space-3)",
              borderRadius: "var(--radius-sm)",
              fontSize: "13px",
              alignItems: "center",
              background: sel ? "var(--th-gold-wash-1)" : "transparent",
              border: `1px solid ${sel ? "var(--th-border-gold)" : "transparent"}`,
              marginBlockEnd: "2px",
              cursor: "pointer",
            }}
          >
            <span style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", color: "var(--th-mist)" }}>
              <span style={{ color: r.iconColor, flexShrink: 0 }} aria-hidden>{r.glyph}</span>
              {r.name}
            </span>
            <span style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", color: "var(--th-text-4)" }}>
              {r.size === "—" ? r.size : r.size}
            </span>
            <span style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", color: "var(--th-text-4)" }}>
              {r.date}
            </span>
          </div>
        );
      })}
    </div>
  );
}
