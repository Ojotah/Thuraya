"use client";
// Avatar (S-17): user = gold initials disc; AI = a live idle Pleiades cluster.
import { Pleiades } from "../../../src/lib/sky/react.tsx";

export function Avatar({
  kind,
  initials,
  size = 36,
}: {
  kind: "user" | "ai";
  initials?: string;
  size?: number;
}): React.ReactElement {
  if (kind === "ai") {
    return (
      <span style={{ inlineSize: size, blockSize: size, display: "inline-block", borderRadius: "var(--radius-full)", overflow: "hidden" }}>
        <Pleiades state="idle" scale={0.9} />
      </span>
    );
  }
  return (
    <span
      style={{
        inlineSize: size,
        blockSize: size,
        display: "grid",
        placeItems: "center",
        borderRadius: "var(--radius-full)",
        background: "var(--th-gold-wash-2)",
        border: "1px solid var(--th-border-gold)",
        color: "var(--th-gold-hi)",
        fontFamily: "var(--th-display)",
        fontSize: `calc(${size}px * 0.4)`,
        fontWeight: "var(--weight-semibold)",
      }}
    >
      {initials ?? "؟"}
    </span>
  );
}
