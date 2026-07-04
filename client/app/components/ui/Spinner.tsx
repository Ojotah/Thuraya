"use client";
// Spinner (S-18): a plain gold ring, or the "Thuraya spinner" = a thinking Pleiades cluster.
import { Pleiades } from "../../../src/lib/sky/react.tsx";

export function Spinner({ size = 20, thuraya = false }: { size?: number; thuraya?: boolean }): React.ReactElement {
  if (thuraya) {
    return (
      <span style={{ inlineSize: size, blockSize: size, display: "inline-block" }}>
        <Pleiades state="thinking" scale={1} />
      </span>
    );
  }
  return (
    <span
      aria-label="loading"
      style={{
        inlineSize: size,
        blockSize: size,
        display: "inline-block",
        border: "2px solid var(--th-track)",
        borderTopColor: "var(--th-gold)",
        borderRadius: "var(--radius-full)",
        animation: "th-spin 700ms linear infinite",
      }}
    />
  );
}
