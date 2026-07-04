"use client";
// Progress bar (S-18): determinate gold fill (400ms ease) or indeterminate shimmer.
export function ProgressBar({
  value,
  indeterminate = false,
}: {
  value?: number; // 0..1
  indeterminate?: boolean;
}): React.ReactElement {
  return (
    <div
      role="progressbar"
      aria-valuenow={indeterminate ? undefined : Math.round((value ?? 0) * 100)}
      style={{
        inlineSize: "100%",
        blockSize: "6px",
        borderRadius: "var(--radius-full)",
        background: "var(--th-track)",
        overflow: "hidden",
        position: "relative",
      }}
    >
      {indeterminate ? (
        <span
          style={{
            position: "absolute",
            insetBlock: 0,
            inlineSize: "40%",
            borderRadius: "var(--radius-full)",
            background: "var(--gradient-gold)",
            backgroundSize: "200% 100%",
            animation: "th-shimmer 1.2s linear infinite",
          }}
        />
      ) : (
        <span
          style={{
            display: "block",
            blockSize: "100%",
            inlineSize: `${Math.max(0, Math.min(1, value ?? 0)) * 100}%`,
            borderRadius: "var(--radius-full)",
            background: "var(--gradient-gold)",
            transition: "inline-size 400ms var(--th-expo)",
          }}
        />
      )}
    </div>
  );
}
