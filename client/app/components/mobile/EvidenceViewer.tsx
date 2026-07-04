"use client";
// Mobile evidence viewer (D6) — the evidence-box pattern expanded: what Thuraya did + proof.
import { useI18n } from "../../../src/i18n/index.tsx";
import { GlassCard } from "../ui/GlassCard.tsx";
import { Icon } from "../ui/icons.tsx";
import { ModalityTag } from "../ui/ModalityTag.tsx";

export function EvidenceViewer(): React.ReactElement {
  const { t, num } = useI18n();
  const items = [
    { icon: "check" as const, text: t("control.installDone"), modality: "voice" as const },
    { icon: "file-text" as const, text: t("viewers.doc"), modality: "text" as const },
    { icon: "shield-check" as const, text: t("tier3.recovery"), modality: "gesture" as const },
  ];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
      <span className="th-overline">{t("mobile.evidence")} · +{num(items.length)}</span>
      {items.map((it, i) => (
        <GlassCard key={i} style={{ padding: "var(--space-4)", display: "flex", gap: "var(--space-3)", alignItems: "flex-start" }}>
          <Icon name={it.icon} size={18} style={{ color: "var(--th-success-hi)", marginBlockStart: "2px" }} />
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
            <span style={{ fontSize: "var(--text-body-sm)", color: "var(--th-mist)" }}>{it.text}</span>
            <ModalityTag modality={it.modality} />
          </div>
        </GlassCard>
      ))}
    </div>
  );
}
