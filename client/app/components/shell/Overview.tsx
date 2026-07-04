"use client";
// Overview / mission control (S-33): zoomed-out constellation cards, one per sky. The active
// sky gets a gold border + "Current" pill; a sky with a running task gets a breathing dot.
import { useI18n } from "../../../src/i18n/index.tsx";
import { SkyCanvas } from "../../../src/lib/sky/react.tsx";
import { Icon } from "../ui/icons.tsx";

export interface OverviewSky {
  id: string;
  name: string;
  starCount: number;
  active: boolean;
  taskRunning: boolean;
}

export function Overview({ skies, onEnter, onDelete, onCreate }: { skies: OverviewSky[]; onEnter: (id: string) => void; onDelete?: (id: string) => void; onCreate?: () => void }): React.ReactElement {
  const { t } = useI18n();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)" }}>
        <h2 style={{ fontSize: "var(--text-display-sm)" }}>{t("overview.title")}</h2>
        <p style={{ margin: 0, color: "var(--th-text-3)", fontSize: "var(--text-body-sm)" }}>{t("overview.subtitle")}</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "var(--space-4)" }}>
        {skies.map((s) => (
          <button
            key={s.id}
            onClick={() => onEnter(s.id)}
            className="th-overview-card th-focusable"
            data-active={s.active || undefined}
            style={{
              position: "relative",
              blockSize: "230px",
              borderRadius: "var(--radius-lg)",
              overflow: "hidden",
              cursor: "pointer",
              textAlign: "start",
              padding: 0,
              border: s.active ? "1px solid var(--th-border-gold)" : "1px solid var(--th-border-subtle)",
              background: s.active ? "var(--th-bg-sky)" : "var(--th-bg-sky-quiet)",
              boxShadow: s.active ? "0 0 34px rgba(212,161,58,.14)" : "none",
              transition: "transform var(--th-med) var(--th-expo), border-color var(--th-med) var(--th-expo)",
            }}
          >
            <SkyCanvas density={s.active ? 0.9 : 0.7} style={{ position: "absolute", inset: 0 }} aria-hidden />
            {onDelete && (
              <span
                role="button"
                tabIndex={0}
                title={t("files.delete")}
                onClick={(e) => { e.stopPropagation(); onDelete(s.id); }}
                style={{ position: "absolute", insetBlockStart: "var(--space-2)", insetInlineEnd: "var(--space-2)", inlineSize: "24px", blockSize: "24px", display: "grid", placeItems: "center", borderRadius: "var(--radius-full)", background: "var(--th-scrim-4)", color: "var(--th-tier3-text)", cursor: "pointer" }}
              >
                <Icon name="trash-2" size={13} />
              </span>
            )}
            <div
              style={{
                position: "absolute",
                insetInline: "var(--space-4)",
                bottom: "var(--space-3)",
                display: "flex",
                flexDirection: "column",
                gap: "var(--space-1)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                <span style={{ fontSize: "14.5px", fontWeight: "var(--weight-semibold)" }}>{s.name}</span>
                {s.active && (
                  <span
                    style={{
                      fontSize: "10.5px",
                      letterSpacing: ".16em",
                      textTransform: "uppercase",
                      color: "var(--text-on-gold)",
                      background: "var(--gradient-gold)",
                      borderRadius: "var(--radius-full)",
                      padding: "2px var(--space-2)",
                    }}
                  >
                    {t("shell.currentSky")}
                  </span>
                )}
              </div>
              <span style={{ fontSize: "11.5px", color: "var(--th-text-4)", display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                {t("overview.starCount", { count: s.starCount })}
                {" · "}
                {s.taskRunning ? (
                  <>
                    {t("overview.taskRunning")}
                    <span
                      className="th-breathe"
                      style={{ inlineSize: "8px", blockSize: "8px", borderRadius: "50%", background: "var(--th-gold-mid)", boxShadow: "0 0 10px rgba(212,161,58,.9)" }}
                    />
                  </>
                ) : (
                  t("overview.quiet")
                )}
              </span>
            </div>
          </button>
        ))}
        {onCreate && (
          <button
            onClick={onCreate}
            className="th-overview-card th-focusable"
            style={{ blockSize: "230px", borderRadius: "var(--radius-lg)", cursor: "pointer", border: "1px dashed var(--th-border-strong)", background: "var(--th-fill-1)", color: "var(--th-text-3)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "var(--space-2)", transition: "transform var(--th-med) var(--th-expo)" }}
          >
            <Icon name="plus" size={26} style={{ color: "var(--th-gold)" }} />
            <span style={{ fontSize: "var(--text-body-sm)" }}>{t("shell.newSky")}</span>
          </button>
        )}
      </div>
      <style>{`
        .th-overview-card:hover { transform: translateY(-4px); }
      `}</style>
    </div>
  );
}
