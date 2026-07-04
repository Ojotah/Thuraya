"use client";
// Notification center (S-83, D7) — a thin derived drawer over the toast/notice vocabulary,
// listing recent passive notices (tier-1/read feed) from the ws context. Deliberately simple
// so a dedicated design can replace it later.
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { GlassCard } from "../ui/GlassCard.tsx";
import { Button } from "../ui/Button.tsx";
import { Icon } from "../ui/icons.tsx";

export function NotificationCenter(): React.ReactElement {
  const { t } = useI18n();
  const { notices, dismissNotice, pushNotice } = useWs();

  return (
    <GlassCard deep style={{ inlineSize: "min(100%, 340px)", padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span className="th-overline">{t("notify.title")}</span>
        {notices.length > 0 && (
          <button onClick={() => notices.forEach((n) => dismissNotice(n.id))} className="th-focusable" style={{ background: "transparent", border: "none", color: "var(--th-text-4)", cursor: "pointer", fontSize: "var(--text-caption)" }}>
            {t("notify.clearAll")}
          </button>
        )}
      </div>
      {notices.length === 0 ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--space-2)", padding: "var(--space-6) 0", color: "var(--th-text-4)" }}>
          <Icon name="moon" size={24} />
          <span style={{ fontSize: "var(--text-body-sm)" }}>{t("notify.empty")}</span>
          {/* dev affordance: seed a sample notice */}
          <Button variant="ghost" size="s" onClick={() => pushNotice(t("tier1.logged"), "read")}>{t("tier1.badge")}</Button>
        </div>
      ) : (
        notices.slice().reverse().map((n) => (
          <div key={n.id} style={{ display: "flex", alignItems: "flex-start", gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-sm)", background: "var(--th-fill-2)", border: "1px solid var(--th-border)" }}>
            <span aria-hidden style={{ inlineSize: "6px", blockSize: "6px", borderRadius: "var(--radius-full)", background: "var(--th-tier1)", marginBlockStart: "6px", flexShrink: 0 }} />
            <span style={{ flex: 1, fontSize: "var(--text-body-sm)", color: "var(--th-mist)" }}>{n.text}</span>
            <button onClick={() => dismissNotice(n.id)} className="th-focusable" style={{ background: "transparent", border: "none", color: "var(--th-text-4)", cursor: "pointer" }} aria-label={t("toast.dismiss")}>
              <Icon name="x" size={14} />
            </button>
          </div>
        ))
      )}
    </GlassCard>
  );
}
