"use client";
export function Radio({
  checked,
  onChange,
  label,
  name,
  disabled = false,
}: {
  checked: boolean;
  onChange: () => void;
  label?: string;
  name?: string;
  disabled?: boolean;
}): React.ReactElement {
  return (
    <label style={{ display: "inline-flex", alignItems: "center", gap: "var(--space-2)", cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1 }}>
      <button
        role="radio"
        aria-checked={checked}
        name={name}
        disabled={disabled}
        onClick={onChange}
        className="th-focusable"
        style={{
          inlineSize: "20px",
          blockSize: "20px",
          borderRadius: "var(--radius-full)",
          border: `1px solid ${checked ? "var(--th-border-gold)" : "var(--th-border-strong)"}`,
          background: "var(--th-fill-1)",
          display: "grid",
          placeItems: "center",
          cursor: "inherit",
          padding: 0,
        }}
      >
        {checked && <span style={{ inlineSize: "10px", blockSize: "10px", borderRadius: "var(--radius-full)", background: "var(--gradient-gold)" }} />}
      </button>
      {label && <span style={{ fontSize: "var(--text-body-sm)" }}>{label}</span>}
    </label>
  );
}
