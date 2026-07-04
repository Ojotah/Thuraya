"use client";
// Modality tag: صوت / إيماءة / نص / رؤية — the intent's originating channel (S-14, §4.3).
import { useI18n } from "../../../src/i18n/index.tsx";
import { Icon, type IconName } from "./icons.tsx";

export type Modality = "voice" | "gesture" | "text" | "vision";

const ICON: Record<Modality, IconName> = { voice: "mic", gesture: "hand", text: "keyboard", vision: "eye" };

export function ModalityTag({ modality }: { modality: Modality }): React.ReactElement {
  const { t } = useI18n();
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "var(--space-1)",
        padding: "2px var(--space-2)",
        borderRadius: "var(--radius-full)",
        fontSize: "var(--text-overline)",
        color: "var(--text-tertiary)",
        background: "var(--th-fill-2)",
        border: "1px solid var(--th-border)",
      }}
    >
      <Icon name={ICON[modality]} size={12} />
      {t(`timeline.modality_${modality}`)}
    </span>
  );
}
