"use client";
// Timeline / audit view (S-82, §8) — a build-now P5 surface: every action logged with its
// timestamp, tier, originating modality, and result. Hosts the Timeline widget (U9) inside a
// star, adds a tier filter. (D5 — synthesized; no dedicated mockup existed.)
import { useMemo, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { GlassCard } from "../ui/GlassCard.tsx";
import { Segmented } from "../ui/Segmented.tsx";
import { Timeline, type TimelineData, type TimelineEntry } from "../widgets/Timeline.tsx";
import type { Tier } from "../ui/TierBadge.tsx";

const SAMPLE: TimelineEntry[] = [
  { timestamp: "14:02:11", action: "read_file ~/notes/roadmap.md", tier: "read", modality: "voice", result: "ok" },
  { timestamp: "14:03:47", action: "write_file ~/notes/roadmap.md", tier: "reversible", modality: "text", result: "ok" },
  { timestamp: "14:05:22", action: "manage_package install ffmpeg", tier: "reversible", modality: "voice", result: "ok" },
  { timestamp: "14:09:03", action: "delete_file ~/tmp/old.zip", tier: "destructive", modality: "gesture", result: "ok" },
  { timestamp: "14:12:35", action: "systemctl restart nginx", tier: "system", modality: "text", result: "pending" },
  { timestamp: "14:15:10", action: "web_search “ffmpeg gpu encode”", tier: "read", modality: "vision", result: "error" },
];

type FilterVal = "all" | Tier;

export function AuditView(): React.ReactElement {
  const { t } = useI18n();
  const [filter, setFilter] = useState<FilterVal>("all");

  const data: TimelineData = useMemo(
    () => ({ entries: filter === "all" ? SAMPLE : SAMPLE.filter((e) => e.tier === filter) }),
    [filter],
  );

  return (
    <GlassCard style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-4)", maxInlineSize: "560px" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)" }}>
        <span className="th-overline">{t("timeline.title")}</span>
        <p style={{ margin: 0, fontSize: "var(--text-body-sm)", color: "var(--th-text-3)" }}>{t("timeline.subtitle")}</p>
      </div>
      <Segmented
        size="s"
        value={filter}
        onChange={(v) => setFilter(v as FilterVal)}
        options={[
          { value: "all", label: t("timeline.filterTier") },
          { value: "read", label: t("tier1.badge") },
          { value: "reversible", label: t("tier2.badge") },
          { value: "destructive", label: t("tier3.badge") },
          { value: "system", label: t("tier4.badge") },
        ]}
      />
      <Timeline data={data} />
    </GlassCard>
  );
}
