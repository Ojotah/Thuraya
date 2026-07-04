"use client";
// Markdown preview — «جناح الغراب» GIENAH · MARKDOWN (viewers.md §4.8). Rendered treatments
// only (heading, bullets, inline code, blockquote) — not a full markdown parser in P5.
import { ViewerFrame } from "./ViewerFrame.tsx";

export function MarkdownViewer({ onClose }: { onClose?: () => void }): React.ReactElement {
  return (
    <ViewerFrame starNameAr="جناح الغراب" monoTag="GIENAH · MARKDOWN" onClose={onClose}>
      <div style={{ padding: "14px var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
        <h1 style={{ margin: 0, fontFamily: "var(--th-display)", fontSize: "18px", fontWeight: 600, color: "var(--text-primary)" }}>
          خطة إطلاق الثريّا
        </h1>
        <div style={{ fontSize: "12.5px", lineHeight: 1.8, color: "var(--th-text-3)" }}>
          <div>
            • تجهيز{" "}
            <code
              style={{
                fontFamily: "var(--th-mono)",
                fontSize: "11px",
                color: "var(--gold-300)",
                background: "var(--th-gold-wash-2)",
                padding: "1px 6px",
                borderRadius: "5px",
              }}
            >
              sky_engine
            </code>{" "}
            للعرض
          </div>
          <div>• مراجعة كوكبة «البحث»</div>
        </div>
        <blockquote
          style={{
            margin: 0,
            fontSize: "12px",
            lineHeight: 1.7,
            color: "var(--th-mist)",
            borderInlineStart: "2px solid var(--th-gold)",
            paddingInlineStart: "10px",
            fontStyle: "italic",
          }}
        >
          «النجوم لا تُستعجل — تُرصد.»
        </blockquote>
      </div>
    </ViewerFrame>
  );
}
