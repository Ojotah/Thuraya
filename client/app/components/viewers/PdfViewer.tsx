"use client";
// PDF viewer — «سهيل» CANOPUS · PDF (viewers.md §4.5). Thumb rail + rendered page mock + counter.
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { Icon } from "../ui/index.ts";
import { ViewerFrame } from "./ViewerFrame.tsx";

export function PdfViewer({ pageCount = 12, onClose }: { pageCount?: number; onClose?: () => void }): React.ReactElement {
  const { num } = useI18n();
  const [page, setPage] = useState(3);

  return (
    <ViewerFrame
      starNameAr="سهيل"
      monoTag="CANOPUS · PDF"
      onClose={onClose}
      meta={
        <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--th-text-4)" }}>
          <Icon name="search" size={13} />
          <Icon name="list-tree" size={13} />
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px" }}>
            {num(page)} / {num(pageCount)}
          </span>
        </div>
      }
    >
      <div style={{ display: "flex", height: "216px" }}>
        <div
          className="th-scroll"
          style={{
            width: "62px",
            borderInlineEnd: "1px solid var(--th-border)",
            padding: "var(--space-2)",
            display: "flex",
            flexDirection: "column",
            gap: "6px",
            overflowY: "auto",
          }}
        >
          {Array.from({ length: 4 }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setPage(n)}
              style={{
                height: "54px",
                borderRadius: "6px",
                background: "var(--th-paper-2)",
                border: `2px solid ${n === page ? "var(--th-gold)" : "transparent"}`,
                opacity: n === page ? 1 : 0.5,
                transition: "all var(--th-med)",
                cursor: "pointer",
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "center",
              }}
            >
              <span style={{ fontFamily: "var(--th-mono)", fontSize: "8px", color: "var(--th-paper-5)" }}>{n}</span>
            </button>
          ))}
        </div>
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", background: "var(--th-stage-bg)", padding: "var(--space-3)" }}>
          <div
            key={page}
            className="th-enter-settle"
            style={{
              width: "130px",
              height: "176px",
              borderRadius: "4px",
              background: "var(--th-paper-1)",
              boxShadow: "var(--shadow-md)",
              padding: "14px 12px",
              display: "flex",
              flexDirection: "column",
              gap: "6px",
            }}
          >
            <div style={{ height: "8px", width: "62%", borderRadius: "3px", background: "var(--th-paper-5)" }} />
            {["92%", "86%", "90%", "55%"].map((w, i) => (
              <div key={i} style={{ height: "4px", borderRadius: "2px", background: "var(--th-paper-4)", width: w }} />
            ))}
            <div style={{ height: "26px", width: "100%", borderRadius: "3px", background: "var(--th-paper-3)", marginTop: "4px" }} />
            {["88%", "70%"].map((w, i) => (
              <div key={i} style={{ height: "4px", borderRadius: "2px", background: "var(--th-paper-4)", width: w }} />
            ))}
          </div>
        </div>
      </div>
    </ViewerFrame>
  );
}
