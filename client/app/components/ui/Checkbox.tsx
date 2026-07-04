"use client";
import { Icon } from "./icons.tsx";

export function Checkbox({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
  disabled?: boolean;
}): React.ReactElement {
  return (
    <label style={{ display: "inline-flex", alignItems: "center", gap: "var(--space-2)", cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1 }}>
      <button
        role="checkbox"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="th-focusable"
        style={{
          inlineSize: "20px",
          blockSize: "20px",
          borderRadius: "var(--radius-xs)",
          border: `1px solid ${checked ? "var(--th-border-gold)" : "var(--th-border-strong)"}`,
          background: checked ? "var(--gradient-gold)" : "var(--th-fill-1)",
          color: "var(--text-on-gold)",
          display: "grid",
          placeItems: "center",
          cursor: "inherit",
          padding: 0,
        }}
      >
        {checked && <Icon name="check" size={14} strokeWidth={2.5} />}
      </button>
      {label && <span style={{ fontSize: "var(--text-body-sm)" }}>{label}</span>}
    </label>
  );
}
