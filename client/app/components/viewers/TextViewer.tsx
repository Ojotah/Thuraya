"use client";
// Plain-text viewer — «الفرد» ALPHARD · TXT (viewers.md §4.9). LTR island.
import { ViewerFrame } from "./ViewerFrame.tsx";

export function TextViewer({
  content = "notes.txt — 3 lines\nwake word threshold: 0.82\nfallback: keyboard input",
  onClose,
}: {
  content?: string;
  onClose?: () => void;
}): React.ReactElement {
  return (
    <ViewerFrame
      starNameAr="الفرد"
      monoTag="ALPHARD · TXT"
      gliphGold={false}
      onClose={onClose}
      meta={<span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", color: "var(--th-text-4)" }}>UTF-8 · LF</span>}
    >
      <pre
        dir="ltr"
        style={{
          margin: 0,
          padding: "12px 16px",
          fontFamily: "var(--th-mono)",
          fontSize: "11.5px",
          lineHeight: 1.9,
          color: "var(--th-mist)",
          whiteSpace: "pre-wrap",
        }}
      >
        {content}
      </pre>
    </ViewerFrame>
  );
}
