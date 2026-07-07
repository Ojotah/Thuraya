"use client";
// A SAFE, dependency-free markdown-lite renderer for the thinking star's final answer (and any
// place model TEXT is shown). Reasoning models like NVIDIA Nemotron emit markdown — headings,
// **bold**, `code`, lists, > quotes — so rendering it as structured React elements (NEVER
// dangerouslySetInnerHTML — invariant #7 / the P2-1 no-markup check) turns raw text into a
// "beautiful, parsed" answer while keeping the model's output strictly as DATA the app renders.
import React from "react";

// Inline spans: **bold**, *italic*, `code`. Split on the tokens, keep delimiters, map to elements.
function renderInline(text: string, keyBase: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const tok = m[0];
    const key = `${keyBase}-${i++}`;
    if (tok.startsWith("**")) {
      parts.push(<strong key={key} style={{ color: "var(--text-primary)", fontWeight: "var(--weight-semibold)" }}>{tok.slice(2, -2)}</strong>);
    } else if (tok.startsWith("`")) {
      parts.push(
        <code key={key} style={{ fontFamily: "var(--th-mono)", fontSize: "0.92em", background: "var(--th-well)", border: "1px solid var(--th-border)", borderRadius: "4px", padding: "0 4px" }}>
          {tok.slice(1, -1)}
        </code>,
      );
    } else {
      parts.push(<em key={key}>{tok.slice(1, -1)}</em>);
    }
    last = m.index + tok.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

/** Block-level: headings (#..), bullet/numbered lists, blockquotes, paragraphs. Line-based. */
export default function MarkdownLite({ text }: { text: string }): React.ReactElement {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let key = 0;

  const flushList = () => {
    if (!list) return;
    const items = list.items;
    blocks.push(
      list.ordered ? (
        <ol key={`b${key++}`} style={{ margin: "2px 0", paddingInlineStart: "1.3em", display: "flex", flexDirection: "column", gap: "2px" }}>
          {items.map((it, j) => <li key={j}>{renderInline(it, `li${key}-${j}`)}</li>)}
        </ol>
      ) : (
        <ul key={`b${key++}`} style={{ margin: "2px 0", paddingInlineStart: "1.2em", display: "flex", flexDirection: "column", gap: "2px" }}>
          {items.map((it, j) => <li key={j}>{renderInline(it, `li${key}-${j}`)}</li>)}
        </ul>
      ),
    );
    list = null;
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    const quote = /^>\s?(.*)$/.exec(line);

    if (bullet) {
      if (!list || list.ordered) { flushList(); list = { ordered: false, items: [] }; }
      list.items.push(bullet[1]);
      continue;
    }
    if (numbered) {
      if (!list || !list.ordered) { flushList(); list = { ordered: true, items: [] }; }
      list.items.push(numbered[1]);
      continue;
    }
    flushList();
    if (heading) {
      const level = heading[1].length;
      blocks.push(
        <div key={`b${key++}`} style={{ fontFamily: "var(--th-display)", fontWeight: "var(--weight-semibold)", color: "var(--text-primary)", fontSize: level <= 2 ? "var(--text-body-lg)" : "var(--text-body)", marginBlockStart: blocks.length ? "4px" : 0 }}>
          {renderInline(heading[2], `h${key}`)}
        </div>,
      );
    } else if (quote) {
      blocks.push(
        <div key={`b${key++}`} style={{ borderInlineStart: "2px solid var(--th-border-gold)", paddingInlineStart: "var(--space-2)", color: "var(--text-secondary)", fontStyle: "italic" }}>
          {renderInline(quote[1], `q${key}`)}
        </div>,
      );
    } else if (line.trim().length > 0) {
      blocks.push(<p key={`b${key++}`} style={{ margin: 0 }}>{renderInline(line, `p${key}`)}</p>);
    }
  }
  flushList();

  return <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>{blocks}</div>;
}
