"use client";
// timeline widget (S-49, synthesized per MASTER-SPEC D5 — no mockup exists): a node +
// connector rail with rows {mono timestamp, action, TierBadge, ModalityTag, result glyph}.
// Built from Wezen's node/connector rail (PlanFlow) + the news-widget row rhythm + tier
// badges + modality tags. Hosted directly here, and by AuditView (U14) with tier filtering.
import { useI18n } from "../../../src/i18n/index.tsx";
import { TierBadge, ModalityTag, type Tier, type Modality } from "../ui/index.ts";
import { WidgetShell, streakDelay, type WidgetState } from "./WidgetShell.tsx";

export interface TimelineEntry {
  timestamp: string; // mono, LTR, e.g. "14:02:11"
  action: string;
  tier: Tier;
  modality: Modality;
  result: "ok" | "error" | "pending";
}

export interface TimelineData {
  entries: TimelineEntry[];
}

const RESULT_GLYPH: Record<TimelineEntry["result"], { glyph: string; color: string }> = {
  ok: { glyph: "✓", color: "var(--th-success-hi)" },
  error: { glyph: "✕", color: "var(--th-tier3-text)" },
  pending: { glyph: "●", color: "var(--th-text-4)" },
};

export function Timeline({
  data,
  stream,
  name = "الخط الزمني",
  annotation = "TIMELINE · AUDIT",
  state = "ready",
}: {
  data: TimelineData;
  stream?: string | null;
  name?: string;
  annotation?: string;
  state?: WidgetState;
}): React.ReactElement {
  const { t } = useI18n();
  const entries = data.entries ?? [];

  return (
    <WidgetShell name={name} annotation={annotation} state={entries.length === 0 ? "empty" : state}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        {entries.length === 0 && <p style={{ fontSize: "var(--text-body-sm)", color: "var(--th-text-4)" }}>{t("timeline.empty")}</p>}
        {entries.map((entry, i) => {
          const isLast = i === entries.length - 1;
          const r = RESULT_GLYPH[entry.result];
          return (
            <div key={i} className="th-enter-streak" style={{ display: "flex", gap: "var(--space-3)", alignItems: "flex-start", ...streakDelay(i) }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                <span
                  style={{
                    inlineSize: 20,
                    blockSize: 20,
                    borderRadius: "var(--radius-full)",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "10px",
                    color: r.color,
                    border: `1px solid ${r.color}`,
                    background: "var(--th-fill-1)",
                    flexShrink: 0,
                  }}
                >
                  {r.glyph}
                </span>
                {!isLast && <span style={{ inlineSize: 1, blockSize: 28, background: "var(--th-border)" }} />}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "4px", paddingBlockEnd: "var(--space-3)", flex: 1, minInlineSize: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}>
                  <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", color: "var(--th-text-4)" }}>
                    {entry.timestamp}
                  </span>
                  <TierBadge tier={entry.tier} />
                  <ModalityTag modality={entry.modality} />
                </div>
                <span style={{ fontSize: "12.5px", color: "var(--text-primary)" }}>{entry.action}</span>
              </div>
            </div>
          );
        })}
      </div>
      {/* P6 wires `stream` for live timeline appends. */}
    </WidgetShell>
  );
}
