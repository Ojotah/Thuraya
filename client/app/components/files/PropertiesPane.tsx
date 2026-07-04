"use client";
// Properties pane (viewers.md §5.1.3): preview tile, meta list, star assignment, open-with.
import { useI18n } from "../../../src/i18n/index.tsx";
import { Button } from "../ui/index.ts";
import type { FileRow } from "./ListView.tsx";

export default function PropertiesPane({ file }: { file: FileRow }): React.ReactElement {
  const { t } = useI18n();

  return (
    <aside
      style={{
        inlineSize: "200px",
        flexShrink: 0,
        borderInlineStart: "1px solid var(--th-border)",
        padding: "var(--space-4)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-3)",
      }}
    >
      <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", letterSpacing: "var(--tracking-overline)", color: "var(--th-text-4)" }}>
        {t("files.info")}
      </span>

      <div
        style={{
          blockSize: "64px",
          borderRadius: "var(--radius-sm)",
          background: "var(--th-code-bg)",
          border: "1px solid var(--th-border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <span style={{ color: file.iconColor, fontSize: "22px" }} aria-hidden>{file.glyph}</span>
      </div>

      <p style={{ margin: 0, fontSize: "12.5px", fontWeight: 600, wordBreak: "break-word" }}>{file.name}</p>

      <dl style={{ margin: 0, display: "flex", flexDirection: "column", gap: "var(--space-1)", fontSize: "11px", color: "var(--th-text-4)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-2)" }}>
          <dt>{t("files.size")}:</dt>
          <dd style={{ margin: 0, fontFamily: "var(--th-mono)", color: "var(--text-tertiary)" }}>{file.size}</dd>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-2)" }}>
          <dt>{t("files.modified")}:</dt>
          <dd style={{ margin: 0, fontFamily: "var(--th-mono)", color: "var(--text-tertiary)" }}>{file.date}</dd>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-2)" }}>
          <dt>{t("files.assignedStar")}:</dt>
          <dd style={{ margin: 0, color: "var(--text-gold)" }}>الدبران ✦</dd>
        </div>
      </dl>

      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)", marginBlockStart: "var(--space-1)" }}>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", letterSpacing: "var(--tracking-overline)", color: "var(--th-text-4)" }}>
          {t("files.openWith")}
        </span>
        <Button variant="primary" size="s" style={{ inlineSize: "100%" }}>
          {t("viewers.pdf")} ✦
        </Button>
        <Button variant="ghost" size="s" style={{ inlineSize: "100%" }}>
          {t("files.summarize")}
        </Button>
      </div>
    </aside>
  );
}
