"use client";
// Shimmer skeletons (S-19): «نجم يتشكّل…». Lines or blocks with staggered delays.
export function Skeleton({
  lines = 3,
  block = false,
  height,
}: {
  lines?: number;
  block?: boolean;
  height?: number;
}): React.ReactElement {
  if (block) {
    return <span className="th-skel" style={{ display: "block", inlineSize: "100%", blockSize: height ?? 120, borderRadius: "var(--radius-md)" }} />;
  }
  return (
    <span style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)", inlineSize: "100%" }}>
      {Array.from({ length: lines }).map((_, i) => (
        <span
          key={i}
          className="th-skel"
          style={{
            display: "block",
            blockSize: "12px",
            inlineSize: i === lines - 1 ? "60%" : "100%",
            borderRadius: "var(--radius-full)",
            animationDelay: `${i * 120}ms`,
          }}
        />
      ))}
    </span>
  );
}
