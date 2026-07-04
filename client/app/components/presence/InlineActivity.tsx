"use client";
// Compact inline presence + text line (S-41 companion) — the terminal/search "acting" pattern.
import { Pleiades } from "../../../src/lib/sky/react.tsx";
import type { PleiadesState } from "../../../src/lib/sky/engine.ts";

export function InlineActivity({
  state = "thinking",
  text,
}: {
  state?: PleiadesState;
  text: string;
}): React.ReactElement {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--space-2)" }}>
      <span style={{ inlineSize: "26px", blockSize: "22px", flexShrink: 0 }}>
        <Pleiades state={state} scale={1.1} />
      </span>
      <span style={{ fontSize: "var(--text-body-sm)", color: "var(--text-secondary)" }}>{text}</span>
    </span>
  );
}
