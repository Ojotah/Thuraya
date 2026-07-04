"use client";
// Gold switch, 46×28 (S-12).
export function Switch({
  checked,
  onChange,
  disabled = false,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  label?: string;
}): React.ReactElement {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="th-focusable"
      style={{
        inlineSize: "46px",
        blockSize: "28px",
        borderRadius: "var(--radius-full)",
        border: `1px solid ${checked ? "var(--th-border-gold)" : "var(--th-border-strong)"}`,
        background: checked ? "var(--gradient-gold)" : "var(--th-fill-2)",
        position: "relative",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        transition: "background var(--th-med) var(--th-expo)",
        padding: 0,
      }}
    >
      <span
        aria-hidden
        style={{
          position: "absolute",
          insetBlockStart: "3px",
          insetInlineStart: checked ? "21px" : "3px",
          inlineSize: "20px",
          blockSize: "20px",
          borderRadius: "var(--radius-full)",
          background: checked ? "var(--text-on-gold)" : "var(--th-star)",
          transition: "inset-inline-start var(--th-med) var(--th-spring)",
          boxShadow: "var(--shadow-sm)",
        }}
      />
    </button>
  );
}
