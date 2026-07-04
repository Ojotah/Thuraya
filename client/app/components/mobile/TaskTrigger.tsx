"use client";
// Mobile task trigger (D6) — launcher tiles at phone width; issues a task, doesn't mirror a sky.
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { GlassCard } from "../ui/GlassCard.tsx";
import { Icon, type IconName } from "../ui/icons.tsx";

const TASKS: { icon: IconName; key: string }[] = [
  { icon: "search", key: "web.search" },
  { icon: "folder", key: "files.title" },
  { icon: "terminal", key: "terminal.title" },
  { icon: "camera", key: "camera.title" },
  { icon: "power", key: "control.power" },
  { icon: "bookmark", key: "web.bookmarks" },
];

export function TaskTrigger(): React.ReactElement {
  const { t } = useI18n();
  const { sendChat } = useWs();
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "var(--space-3)" }}>
      {TASKS.map((tk) => (
        <GlassCard key={tk.key} as="button" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--space-2)", cursor: "pointer", color: "var(--th-mist)" }}>
          <Icon name={tk.icon} size={24} style={{ color: "var(--th-gold)" }} />
          <span style={{ fontSize: "var(--text-body-sm)" }}>{t(tk.key)}</span>
        </GlassCard>
      ))}
      <GlassCard as="button" onClick={() => sendChat(t("mobile.trigger"))} style={{ gridColumn: "1 / -1", padding: "var(--space-4)", display: "flex", alignItems: "center", justifyContent: "center", gap: "var(--space-2)", cursor: "pointer", color: "var(--th-gold-hi)" }}>
        <Icon name="mic" size={18} />{t("mobile.trigger")}
      </GlassCard>
    </div>
  );
}
