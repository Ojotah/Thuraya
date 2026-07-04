"use client";
// Collapsible JSON tree — «الثعبان» THUBAN · JSON (viewers.md §4.10). LTR island.
import { useState } from "react";
import { ViewerFrame } from "./ViewerFrame.tsx";

export function JsonTree({ onClose }: { onClose?: () => void }): React.ReactElement {
  const [openA, setOpenA] = useState(true);
  const [openB, setOpenB] = useState(false);

  return (
    <ViewerFrame starNameAr="الثعبان" monoTag="THUBAN · JSON" onClose={onClose}>
      <div dir="ltr" style={{ padding: "12px 16px", fontFamily: "var(--th-mono)", fontSize: "11.5px", lineHeight: 2 }}>
        <div style={{ color: "var(--th-code-plain)" }}>{"{"}</div>

        <div style={{ paddingInlineStart: "14px", cursor: "pointer" }} onClick={() => setOpenA((v) => !v)}>
          <span
            aria-hidden
            style={{
              color: "var(--th-gold)",
              display: "inline-block",
              transform: `rotate(${openA ? 90 : 0}deg)`,
              transition: "transform var(--th-med)",
            }}
          >
            ▸
          </span>{" "}
          <span style={{ color: "var(--th-info-hi)" }}>&quot;sky&quot;</span>
          <span style={{ color: "var(--th-code-plain)" }}>: {"{"}</span>
          {!openA && <span style={{ color: "var(--th-code-muted)" }}> … 2 keys {"},"}</span>}
        </div>
        {openA && (
          <div className="th-enter-settle" style={{ paddingInlineStart: "40px" }}>
            <div>
              <span style={{ color: "var(--th-info-hi)" }}>&quot;name&quot;</span>
              <span style={{ color: "var(--th-code-plain)" }}>: </span>
              <span style={{ color: "var(--th-success-hi)" }}>&quot;سماء العمل&quot;</span>
              <span style={{ color: "var(--th-code-plain)" }}>,</span>
            </div>
            <div>
              <span style={{ color: "var(--th-info-hi)" }}>&quot;stars&quot;</span>
              <span style={{ color: "var(--th-code-plain)" }}>: </span>
              <span style={{ color: "var(--th-code-number)" }}>5</span>
            </div>
          </div>
        )}
        {openA && <div style={{ paddingInlineStart: "14px", color: "var(--th-code-plain)" }}>{"},"}</div>}

        <div style={{ paddingInlineStart: "14px", cursor: "pointer" }} onClick={() => setOpenB((v) => !v)}>
          <span
            aria-hidden
            style={{
              color: "var(--th-gold)",
              display: "inline-block",
              transform: `rotate(${openB ? 90 : 0}deg)`,
              transition: "transform var(--th-med)",
            }}
          >
            ▸
          </span>{" "}
          <span style={{ color: "var(--th-info-hi)" }}>&quot;pleiades&quot;</span>
          <span style={{ color: "var(--th-code-plain)" }}>: {"{"}</span>
          {!openB && <span style={{ color: "var(--th-code-muted)" }}> … 1 key {"}"}</span>}
        </div>
        {openB && (
          <div className="th-enter-settle" style={{ paddingInlineStart: "40px" }}>
            <div>
              <span style={{ color: "var(--th-info-hi)" }}>&quot;state&quot;</span>
              <span style={{ color: "var(--th-code-plain)" }}>: </span>
              <span style={{ color: "var(--th-success-hi)" }}>&quot;thinking&quot;</span>
            </div>
            <div style={{ color: "var(--th-code-plain)" }}>{"}"}</div>
          </div>
        )}

        <div style={{ color: "var(--th-code-plain)" }}>{"}"}</div>
      </div>
    </ViewerFrame>
  );
}
