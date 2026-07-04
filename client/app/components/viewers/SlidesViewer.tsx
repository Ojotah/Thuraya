"use client";
// Slides viewer — «سيف الجبار» SAIPH · SLIDES (viewers.md §4.11). Slide transitions replay
// th-enter-skyrot; thumb strip below.
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { ViewerFrame } from "./ViewerFrame.tsx";

const SLIDES = [
  { title: "الثريّا — رؤية", bg: "radial-gradient(120% 120% at 50% 0%, var(--th-night-4) 0%, var(--th-night-0) 100%)" },
  { title: "السماء كمساحة عمل", bg: "radial-gradient(120% 120% at 50% 0%, var(--th-night-4) 0%, var(--th-night-1) 100%)" },
  { title: "خارطة الطريق", bg: "linear-gradient(135deg, var(--th-night-3) 0%, var(--th-night-0) 100%)" },
];

export function SlidesViewer({ onClose }: { onClose?: () => void }): React.ReactElement {
  const { num } = useI18n();
  const [idx, setIdx] = useState(0);

  return (
    <ViewerFrame
      starNameAr="سيف الجبار"
      monoTag="SAIPH · SLIDES"
      gliphGold={false}
      onClose={onClose}
      meta={
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", color: "var(--th-text-4)" }}>
          {num(idx + 1)} / {num(SLIDES.length)}
        </span>
      }
      bodyStyle={{ padding: "var(--space-3) var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}
    >
      <div
        key={idx}
        className="th-enter-skyrot"
        style={{
          height: "108px",
          borderRadius: "12px",
          background: SLIDES[idx].bg,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          border: "1px solid var(--th-border-strong)",
        }}
      >
        <span style={{ fontFamily: "var(--th-display)", fontSize: "17px", fontWeight: 600, color: "var(--text-primary)" }}>
          {SLIDES[idx].title}
        </span>
      </div>
      <div style={{ display: "flex", gap: "6px" }}>
        {SLIDES.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setIdx(i)}
            style={{
              flex: 1,
              height: "32px",
              borderRadius: "6px",
              background: SLIDES[i].bg,
              border: `2px solid ${i === idx ? "var(--th-gold)" : "transparent"}`,
              opacity: i === idx ? 1 : 0.5,
              transition: "all var(--th-med)",
              cursor: "pointer",
            }}
          />
        ))}
      </div>
    </ViewerFrame>
  );
}
