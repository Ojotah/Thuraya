"use client";
// Document (Word) summary card — «الأنف» ENIF · DOC (viewers.md §4.12).
import { useI18n } from "../../../src/i18n/index.tsx";
import { ViewerFrame } from "./ViewerFrame.tsx";

export function DocViewer({
  filename = "عقد-الشراكة.docx",
  meta = "١٤ صفحة · عناوين ٣ · جداول ٢",
  onClose,
  onOpenFull,
  onSummarize,
}: {
  filename?: string;
  meta?: string;
  onClose?: () => void;
  onOpenFull?: () => void;
  onSummarize?: () => void;
}): React.ReactElement {
  const { t } = useI18n();
  return (
    <ViewerFrame
      starNameAr="الأنف"
      monoTag="ENIF · DOC"
      gliphGold={false}
      onClose={onClose}
      bodyStyle={{ padding: "var(--space-3) var(--space-4)", display: "flex", gap: "var(--space-3)", alignItems: "center" }}
    >
      <div
        style={{
          width: "74px",
          height: "96px",
          borderRadius: "4px",
          background: "var(--th-paper-1)",
          boxShadow: "var(--shadow-sm)",
          padding: "9px 8px",
          display: "flex",
          flexDirection: "column",
          gap: "4px",
          flexShrink: 0,
        }}
      >
        <div style={{ height: "6px", width: "70%", borderRadius: "2px", background: "var(--th-paper-5)" }} />
        {["95%", "88%", "92%", "60%"].map((w, i) => (
          <div key={i} style={{ height: "3px", borderRadius: "2px", background: "var(--th-paper-4)", width: w }} />
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
        <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>{filename}</span>
        <span style={{ fontSize: "11.5px", color: "var(--th-text-4)" }}>{meta}</span>
        <div style={{ display: "flex", gap: "6px" }}>
          <button
            type="button"
            onClick={onOpenFull}
            style={{
              fontSize: "11.5px",
              padding: "6px 12px",
              borderRadius: "9px",
              border: "none",
              background: "var(--gradient-gold)",
              color: "var(--text-on-gold)",
              cursor: "pointer",
            }}
          >
            {t("viewers.openFull")}
          </button>
          <button
            type="button"
            onClick={onSummarize}
            style={{
              fontSize: "11.5px",
              padding: "6px 12px",
              borderRadius: "9px",
              border: "1px solid var(--th-border-strong)",
              background: "transparent",
              color: "var(--th-text-3)",
              cursor: "pointer",
            }}
          >
            {t("viewers.summarize")}
          </button>
        </div>
      </div>
    </ViewerFrame>
  );
}
