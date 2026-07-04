"use client";
// gauges widget (S-47, DS §2.5 vitals star / terminal-widgets §2.3.7 vitals / Mirzam cost
// bars): SVG rings + labeled bars per metric. Opportunistically renders a `system_info`-shaped
// ToolResult.content when passed as `toolResult` (no coupling — U8/ChatStar hosts it that way).
import { useI18n } from "../../../src/i18n/index.tsx";
import { CountdownRing, ProgressBar } from "../ui/index.ts";
import { WidgetShell, type WidgetState } from "./WidgetShell.tsx";

export interface GaugeRing {
  label: string;
  value: number; // 0..1
  r?: number;
  color?: string;
}

export interface GaugeBar {
  label: string;
  value: number; // 0..1
  color?: string;
  valueText?: string;
}

export interface GaugesData {
  rings?: GaugeRing[];
  bars?: GaugeBar[];
}

/** Shape we opportunistically read off a system_info-style tool result, if provided. */
export interface SystemInfoLike {
  cpu?: number;
  memory?: number;
  disk?: number;
}

function fromSystemInfo(info: SystemInfoLike): GaugesData {
  const rings: GaugeRing[] = [];
  if (info.cpu != null) rings.push({ label: "CPU", value: info.cpu, r: 26, color: "var(--th-gold)" });
  if (info.memory != null) rings.push({ label: "RAM", value: info.memory, r: 22, color: "var(--th-info-hi)" });
  if (info.disk != null) rings.push({ label: "DISK", value: info.disk, r: 44, color: "var(--th-success-hi)" });
  return { rings };
}

export function Gauges({
  data,
  stream,
  toolResult,
  name = "الفكّة",
  annotation = "VITALS",
  state = "ready",
}: {
  data?: GaugesData;
  stream?: string | null;
  /** Optional live system_info-shaped content — opportunistic render path (S-47). */
  toolResult?: SystemInfoLike;
  name?: string;
  annotation?: string;
  state?: WidgetState;
}): React.ReactElement {
  const { t, num } = useI18n();
  const resolved: GaugesData = toolResult ? fromSystemInfo(toolResult) : data ?? {};
  const rings = resolved.rings ?? [];
  const bars = resolved.bars ?? [];
  const empty = rings.length === 0 && bars.length === 0;

  return (
    <WidgetShell name={name} annotation={annotation} state={empty ? "empty" : state} cadence={stream ? t("widgets.live") : "⟳ 5m"}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
        {rings.length > 0 && (
          <div style={{ display: "flex", gap: "var(--space-4)", justifyContent: "center" }}>
            {rings.map((r, i) => (
              <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--space-1)" }}>
                <CountdownRing progress={r.value} r={r.r ?? 26} stroke={r.color ?? "var(--th-gold)"} width={4}>
                  <span style={{ fontSize: "11px", fontWeight: 600 }}>{num(Math.round(r.value * 100))}٪</span>
                </CountdownRing>
                <span style={{ fontSize: "10px", color: "var(--th-text-4)", fontFamily: "var(--th-mono)" }}>{r.label}</span>
              </div>
            ))}
          </div>
        )}
        {bars.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
            {bars.map((b, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
                <span style={{ inlineSize: 90, fontSize: "11.5px", color: "var(--th-text-3)" }}>{b.label}</span>
                <span style={{ flex: 1 }}>
                  <ProgressBar value={b.value} />
                </span>
                <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>
                  {b.valueText ?? `${num(Math.round(b.value * 100))}٪`}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      {/* P6 wires `stream` for live gauge updates. */}
    </WidgetShell>
  );
}
