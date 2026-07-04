"use client";
// Drag ghost (viewers.md §5.1.3): floating pill shown while dragging a multi-selection.
import { useI18n } from "../../../src/i18n/index.tsx";

export default function DragGhost({ target = "التقارير" }: { target?: string }): React.ReactElement {
  const { t } = useI18n();
  return (
    <div
      className="th-breathe"
      style={{
        position: "absolute",
        insetBlockEnd: "var(--space-4)",
        insetInlineEnd: "var(--space-4)",
        display: "flex",
        alignItems: "center",
        gap: "var(--space-2)",
        padding: "var(--space-2) var(--space-4)",
        borderRadius: "var(--radius-full)",
        background: "var(--th-gold-wash-3)",
        backdropFilter: "blur(10px)",
        WebkitBackdropFilter: "blur(10px)",
        border: "1px dashed var(--th-border-gold)",
        boxShadow: "var(--th-glow-gold)",
        transform: "rotate(-3deg)",
        pointerEvents: "none",
      }}
    >
      <span style={{ color: "var(--th-gold)" }} aria-hidden>✦</span>
      <span style={{ fontSize: "11.5px", color: "var(--gold-300)" }}>
        {t("files.dragGhost", { target })}
      </span>
    </div>
  );
}
