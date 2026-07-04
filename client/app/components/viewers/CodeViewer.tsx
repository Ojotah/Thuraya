"use client";
// Code viewer — «رجل الجبار» RIGEL · CODE (viewers.md §4.7). LTR island, syntax palette,
// gutter, one highlighted line, minimap.
import { ViewerFrame } from "./ViewerFrame.tsx";

interface Tok {
  text: string;
  color?: string;
}

const LINES: Tok[][] = [
  [{ text: "class ", color: "var(--th-code-keyword)" }, { text: "Star", color: "var(--th-code-type)" }, { text: ":", color: "var(--th-code-plain)" }],
  [
    { text: "  def ", color: "var(--th-code-keyword)" },
    { text: "__init__", color: "var(--th-code-number)" },
    { text: "(self, name):", color: "var(--th-code-plain)" },
  ],
  [
    { text: "    self.name = name  ", color: "var(--th-code-plain)" },
    { text: "# الدبران…", color: "var(--th-code-muted)" },
  ],
  [{ text: "    self.depth = ", color: "var(--th-code-plain)" }, { text: "0.8", color: "var(--th-code-number)" }],
  [{ text: "", color: "var(--th-code-plain)" }],
  [{ text: "  def ", color: "var(--th-code-keyword)" }, { text: "drift", color: "var(--th-code-number)" }, { text: "(self, t):", color: "var(--th-code-plain)" }],
  [{ text: "    return ", color: "var(--th-code-keyword)" }, { text: "sin(t) * self.depth", color: "var(--th-code-plain)" }],
];

const MINIMAP = [
  { w: "70%", c: "var(--th-code-keyword)" },
  { w: "85%", c: "var(--th-code-dim)" },
  { w: "90%", c: "var(--th-code-number)" },
  { w: "60%", c: "var(--th-code-dim)" },
  { w: "0%", c: "transparent" },
  { w: "75%", c: "var(--th-code-keyword)" },
  { w: "80%", c: "var(--th-code-dim)" },
];

export function CodeViewer({ filename = "sky_engine.py", onClose }: { filename?: string; onClose?: () => void }): React.ReactElement {
  return (
    <ViewerFrame
      starNameAr="رجل الجبار"
      monoTag="RIGEL · CODE"
      onClose={onClose}
      meta={<span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>{filename}</span>}
    >
      <div dir="ltr" style={{ display: "flex", background: "var(--th-code-bg)", height: "200px" }}>
        <div style={{ flex: 1, padding: "12px 0", fontFamily: "var(--th-mono)", fontSize: "11.5px", lineHeight: 1.9, overflow: "hidden" }}>
          {LINES.map((tokens, i) => {
            const highlighted = i === 2;
            return (
              <div
                key={i}
                style={{
                  display: "flex",
                  background: highlighted ? "var(--th-gold-wash-1)" : undefined,
                  borderInlineStart: highlighted ? "2px solid var(--th-gold)" : undefined,
                }}
              >
                <span
                  style={{
                    width: highlighted ? "32px" : "34px",
                    textAlign: "right",
                    paddingInlineEnd: "12px",
                    color: highlighted ? "var(--th-gold-mid)" : "var(--th-code-gutter)",
                    flexShrink: 0,
                  }}
                >
                  {i + 1}
                </span>
                <span>
                  {tokens.map((tok, j) => (
                    <span key={j} style={{ color: tok.color }}>
                      {tok.text}
                    </span>
                  ))}
                </span>
              </div>
            );
          })}
        </div>
        <div
          style={{
            width: "44px",
            borderInlineStart: "1px solid var(--th-border)",
            padding: "var(--space-2) 6px",
            display: "flex",
            flexDirection: "column",
            gap: "2px",
            opacity: 0.6,
          }}
        >
          {MINIMAP.map((m, i) => (
            <div key={i} style={{ height: "2px", borderRadius: "1px", width: m.w, background: m.c }} />
          ))}
        </div>
      </div>
    </ViewerFrame>
  );
}
