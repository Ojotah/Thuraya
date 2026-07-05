"use client";
// Sky-name pill (S-38 adjunct): current sky name + star count, e.g. "SKY-01 · ٣ ✦" (living-sky
// §3b:81-85). Sits inset-inline-start so it mirrors correctly in RTL/LTR.
import { useI18n } from "../../../src/i18n/index.tsx";

export function SkyNamePill({ skyName, skyIndex, starCount }: { skyName: string; skyIndex: number; starCount: number }): React.ReactElement {
  const { num } = useI18n();
  return (
    <div
      style={{
        position: "absolute",
        top: "var(--space-4)",
        insetInlineStart: "var(--space-5)",
        display: "flex",
        alignItems: "center",
        gap: "var(--space-2)",
        padding: "var(--space-2) var(--space-4)",
        borderRadius: "var(--radius-full)",
        background: "var(--th-fill-2)",
        backdropFilter: "blur(var(--glass-blur))",
        WebkitBackdropFilter: "blur(var(--glass-blur))",
        border: "1px solid var(--th-glass-border)",
        zIndex: 70,
      }}
    >
      <span style={{ color: "var(--th-gold)", fontSize: "18px", animation: "th-breathe 1.5s alternate infinite ease-in-out" }}>✦</span>
      <span style={{ fontSize: "var(--text-body)", fontWeight: "var(--weight-bold)" }}>{skyName}</span>
      <span className="th-overline" style={{ fontSize: "12px" }}>
        {`SKY-0${skyIndex} · ${num(starCount)} ✦`}
      </span>
    </div>
  );
}
