"use client";
// Spreadsheet viewer — «مركب» MARKAB · SHEET (viewers.md §4.6). LTR grid, frozen row-number
// gutter, selected-cell ring, totals row, sheet tabs.
import { useState } from "react";
import { ViewerFrame } from "./ViewerFrame.tsx";

interface Row {
  item: string;
  month: string;
  amount: string;
  selected?: boolean;
  total?: boolean;
}

const ROWS: Row[] = [
  { item: "عرض المنتج", month: "يونيو", amount: "1,240.00" },
  { item: "اشتراك API", month: "يونيو", amount: "86.50" },
  { item: "استضافة", month: "يونيو", amount: "412.00", selected: true },
  { item: "الإجمالي", month: "—", amount: "1,738.50", total: true },
];

const TABS = ["يونيو", "مايو", "ملخّص"];

export function SheetViewer({ filename = "ميزانية.xlsx", onClose }: { filename?: string; onClose?: () => void }): React.ReactElement {
  const [tab, setTab] = useState(0);

  return (
    <ViewerFrame
      starNameAr="مركب"
      monoTag="MARKAB · SHEET"
      onClose={onClose}
      meta={<span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>{filename}</span>}
    >
      <div dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px" }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "34px repeat(3,1fr)",
            background: "var(--surface-sunken)",
            borderBottom: "1px solid var(--th-border-strong)",
            color: "var(--th-text-3)",
          }}
        >
          <div style={{ padding: "7px 8px", borderInlineEnd: "1px solid var(--th-border)" }} />
          <div style={{ padding: "7px 10px", borderInlineEnd: "1px solid var(--th-border)" }}>A · البند</div>
          <div style={{ padding: "7px 10px", borderInlineEnd: "1px solid var(--th-border)" }}>B · الشهر</div>
          <div style={{ padding: "7px 10px" }}>C · المبلغ</div>
        </div>
        {ROWS.map((r, i) => (
          <div
            key={i}
            style={{
              display: "grid",
              gridTemplateColumns: "34px repeat(3,1fr)",
              borderBottom: "1px solid var(--th-border)",
              background: r.selected ? "var(--th-gold-wash-1)" : "transparent",
            }}
          >
            <div style={{ padding: "7px 8px", borderInlineEnd: "1px solid var(--th-border)", color: "var(--th-text-4)", background: "var(--surface-sunken)" }}>
              {i + 1}
            </div>
            <div style={{ padding: "7px 10px", borderInlineEnd: "1px solid var(--th-border)", color: "var(--th-mist)" }}>{r.item}</div>
            <div style={{ padding: "7px 10px", borderInlineEnd: "1px solid var(--th-border)", color: "var(--th-text-3)" }}>{r.month}</div>
            <div
              style={{
                padding: "7px 10px",
                color: r.total ? "var(--text-gold)" : r.selected ? "var(--th-gold-hi)" : "var(--th-star-silver)",
                outline: r.selected ? "2px solid var(--th-gold)" : "none",
                outlineOffset: "-2px",
              }}
            >
              {r.amount}
            </div>
          </div>
        ))}
        <div style={{ display: "flex", gap: "2px", padding: "6px 8px", background: "var(--surface-sunken)" }}>
          {TABS.map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => setTab(i)}
              style={{
                fontFamily: "var(--th-mono)",
                fontSize: "10px",
                padding: "4px 12px",
                borderRadius: "7px 7px 0 0",
                border: `1px solid ${i === tab ? "var(--th-border-gold)" : "var(--th-border)"}`,
                borderBottom: "none",
                background: i === tab ? "var(--th-gold-wash-3)" : "transparent",
                color: i === tab ? "var(--gold-300)" : "var(--th-text-4)",
                cursor: "pointer",
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </ViewerFrame>
  );
}
