"use client";
// The Pleiades presence in all states (S-06, components.md §2.2 / design-system.md §2.4).
// Each state is a card: night-sunken surface, the live cluster, Arabic name + English mono
// sub-label + a one-line description. error/offline get distinct label colors. A separate
// lite-tier (2D) row demonstrates the low-fidelity variant, and a motion-contract footnote
// documents the enter/exit choreography. The 5 canonical states satisfy P5-PRESENCE-1;
// error/offline are the design's superset (D17).
import { Pleiades } from "../../../src/lib/sky/react.tsx";
import type { PleiadesState } from "../../../src/lib/sky/engine.ts";
import { useI18n } from "../../../src/i18n/index.tsx";

export const PRESENCE_STATES: PleiadesState[] = [
  "idle", "listening", "thinking", "speaking", "acting", "error", "offline",
];

function labelColor(st: PleiadesState): string {
  if (st === "error") return "var(--th-tier3-text)";
  if (st === "offline") return "var(--th-text-3)";
  return "var(--th-star)";
}

function PresenceCard({ st, size, lite }: { st: PleiadesState; size: number; lite?: boolean }) {
  const { t } = useI18n();
  return (
    <div
      className="th-enter-streak"
      style={{
        display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--space-2)",
        padding: "var(--space-4)", inlineSize: `${size + 48}px`,
        background: "var(--surface-sunken)",
        border: `1px solid ${st === "error" ? "var(--th-tier3-border)" : "var(--th-border-subtle)"}`,
        borderRadius: "var(--radius-lg)",
      }}
    >
      <div style={{ inlineSize: size, blockSize: lite ? size * 0.78 : size }}>
        <Pleiades state={st} scale={1} lite={lite} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px", textAlign: "center" }}>
        <span style={{ fontSize: "var(--text-body-sm)", fontWeight: "var(--weight-semibold)", color: labelColor(st) }}>{t(`presence.${st}.name`)}</span>
        <span className="th-overline" style={{ fontSize: "9.5px" }}>{st}</span>
        {!lite && <span style={{ fontSize: "var(--text-caption)", color: "var(--th-text-3)" }}>{t(`presence.${st}.desc`)}</span>}
      </div>
    </div>
  );
}

export function PresenceStrip({ lite = false, size = 96 }: { lite?: boolean; size?: number }): React.ReactElement {
  const { t } = useI18n();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
      <div style={{ display: "flex", gap: "var(--space-4)", flexWrap: "wrap" }}>
        {PRESENCE_STATES.map((st) => <PresenceCard key={st} st={st} size={size} lite={lite} />)}
      </div>
      {!lite && (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
          <span className="th-overline">{t("presence.liteRow")}</span>
          <div style={{ display: "flex", gap: "var(--space-3)", flexWrap: "wrap" }}>
            {PRESENCE_STATES.map((st) => (
              <div key={st} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--space-1)" }}>
                <div style={{ inlineSize: "72px", blockSize: "56px" }}><Pleiades state={st} scale={1} lite /></div>
                <span className="th-overline" style={{ fontSize: "9px" }}>{st}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <span style={{ fontFamily: "var(--th-mono)", fontSize: "var(--text-overline)", color: "var(--th-text-4)", letterSpacing: ".04em" }} dir="ltr">
        {t("presence.motionNote")}
      </span>
    </div>
  );
}

/** A single presence cell (for embedding as the assistant "face"). */
export function Presence({ state, size = 96, scale = 1, lite = false }: { state: PleiadesState; size?: number; scale?: number; lite?: boolean }): React.ReactElement {
  return (
    <div className="th-enter-streak" style={{ inlineSize: size, blockSize: size }}>
      <Pleiades state={state} scale={scale} lite={lite} />
    </div>
  );
}
