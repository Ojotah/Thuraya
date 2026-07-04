"use client";
// Note — الحضار · ملاحظة (terminal-widgets.md §2.3.9, top half of the stacked notes+todo cell).
// Static sample content — no notes data source exists yet.
import { useI18n } from "../../../src/i18n/index.tsx";

export function Note(): React.ReactElement {
  const { t } = useI18n();
  return (
    <div
      className="th-enter-streak"
      style={{
        borderRadius: "var(--radius-lg)",
        background: "linear-gradient(160deg, var(--th-gold-wash-4), var(--th-gold-wash-1))",
        backdropFilter: "blur(18px)",
        WebkitBackdropFilter: "blur(18px)",
        border: "1px solid var(--th-border-gold)",
        padding: "var(--space-2) var(--space-3)",
        display: "flex",
        flexDirection: "column",
        gap: "6px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
        <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "12px" }}>✦</span>
        <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--th-gold-mid)" }}>{t("ambient.note.title")}</span>
      </div>
      <p style={{ margin: 0, fontSize: "12.5px", lineHeight: 1.8, color: "var(--th-gold-hi)" }}>{t("ambient.note.body")}</p>
    </div>
  );
}
