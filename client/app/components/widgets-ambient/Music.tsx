"use client";
// Music — فم الحوت / FOMALHAUT · MUSIC (terminal-widgets.md §2.3.8). Static — no media-session
// data source exists yet; transport buttons are visual-only.
import { useI18n } from "../../../src/i18n/index.tsx";
import { Icon } from "../ui/index.ts";
import { WidgetShell } from "./WidgetShell.tsx";

export function Music(): React.ReactElement {
  const { t } = useI18n();
  return (
    <WidgetShell name={t("ambient.music.title")} tag={t("ambient.music.tag")}>
      <div style={{ padding: "var(--space-2) var(--space-3)", display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
        <img
          src="/assets/poster-emerald-fest.png"
          alt=""
          style={{ width: "58px", height: "58px", borderRadius: "var(--radius-md)", objectFit: "cover", boxShadow: "var(--shadow-md)" }}
        />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "6px", minWidth: 0 }}>
          <div style={{ fontSize: "12.5px", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {t("ambient.music.track")}
          </div>
          <div style={{ fontSize: "10.5px", color: "var(--th-text-4)" }}>{t("ambient.music.artist")}</div>
          <div style={{ height: "3px", borderRadius: "var(--radius-full)", background: "var(--th-fill-4)" }}>
            <span style={{ display: "block", width: "44%", height: "100%", borderRadius: "var(--radius-full)", background: "var(--gradient-gold)" }} />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
            <button className="th-focusable" aria-hidden style={{ border: "none", background: "transparent", color: "var(--th-mist)", fontSize: "13px", cursor: "pointer" }}>
              ⏮
            </button>
            <button
              className="th-focusable"
              aria-label={t("ambient.music.track")}
              style={{
                width: "30px",
                height: "30px",
                borderRadius: "var(--radius-full)",
                border: "none",
                background: "var(--gradient-gold)",
                color: "var(--text-on-gold)",
                fontSize: "11px",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="pause" size={13} />
            </button>
            <button className="th-focusable" aria-hidden style={{ border: "none", background: "transparent", color: "var(--th-mist)", fontSize: "13px", cursor: "pointer" }}>
              ⏭
            </button>
          </div>
        </div>
      </div>
    </WidgetShell>
  );
}
