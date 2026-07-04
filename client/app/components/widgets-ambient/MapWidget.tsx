"use client";
// Map — المراق / MIRACH · MAP (terminal-widgets.md §2.3.12). Static sample scene — no live
// location/routing data source exists yet.
import { useI18n } from "../../../src/i18n/index.tsx";
import { WidgetShell } from "./WidgetShell.tsx";

export function MapWidget(): React.ReactElement {
  const { t } = useI18n();
  return (
    <WidgetShell name={t("ambient.map.title")} tag={t("ambient.map.tag")}>
      <div
        style={{
          position: "relative",
          height: "128px",
          background:
            "radial-gradient(90% 90% at 60% 40%, var(--th-night-2) 0%, var(--th-night-1) 70%)," +
            "repeating-linear-gradient(0deg, rgba(199,206,219,.05) 0 1px, transparent 1px 22px)," +
            "repeating-linear-gradient(90deg, rgba(199,206,219,.05) 0 1px, transparent 1px 22px)",
        }}
      >
        <svg
          viewBox="0 0 340 128"
          preserveAspectRatio="none"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
          aria-hidden
        >
          <path d="M20,90 C80,70 120,95 170,60 C210,35 260,55 320,30" fill="none" stroke="rgba(143,184,255,.3)" strokeWidth={2} />
          <path d="M60,120 C100,100 150,110 200,88 C250,70 290,80 330,66" fill="none" stroke="rgba(199,206,219,.14)" strokeWidth={1.5} />
        </svg>
        <span
          aria-hidden
          className="th-breathe"
          style={{
            position: "absolute",
            insetBlockStart: "42%",
            insetInlineStart: "48%",
            width: "12px",
            height: "12px",
            borderRadius: "var(--radius-full)",
            background: "var(--th-gold)",
            boxShadow: "0 0 0 4px rgba(212,161,58,.25), 0 0 18px rgba(212,161,58,.8)",
          }}
        />
        <span
          style={{
            position: "absolute",
            insetBlockEnd: "8px",
            insetInlineStart: "10px",
            fontSize: "10.5px",
            color: "var(--th-text-3)",
            background: "var(--th-scrim-4)",
            borderRadius: "7px",
            padding: "3px 9px",
          }}
        >
          {t("ambient.map.caption")}
        </span>
      </div>
    </WidgetShell>
  );
}
