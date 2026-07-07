"use client";
// System monitors — الفكّة / ALPHECCA · VITALS (terminal-widgets.md §2.3.7), Phase 4: REAL.
// Live from system_info (memory/cpu count), power_status (loadavg → CPU pressure, battery), and
// network_status (online). No random walk, no static percentages — honest offline state if the
// daemon can't read the host.
import { useI18n } from "../../../src/i18n/index.tsx";
import { WidgetShell } from "./WidgetShell.tsx";
import { useWidgetData } from "./useWidgetData.ts";

interface SysInfo { value?: Record<string, unknown>; cpu_count?: number; memory?: { total_mb: number; used_mb: number } }
interface Power { ok?: boolean; supplies?: Array<{ type: string; percent?: number; status?: string; online?: boolean }>; on_battery?: boolean; loadavg?: number[] | null }
interface Net { ok?: boolean; online?: boolean }

function clamp01(n: number): number { return Math.max(0, Math.min(1, n)); }

export function Vitals(): React.ReactElement {
  const { t, num } = useI18n();
  const sys = useWidgetData<SysInfo>("system_info", {}, 6000);
  const power = useWidgetData<Power>("power_status", {}, 30000);
  const net = useWidgetData<Net>("network_status", {}, 30000);

  const s = (sys.data?.value ?? sys.data ?? {}) as { cpu_count?: number; memory?: { total_mb: number; used_mb: number } };
  const cpuCount = s.cpu_count ?? 1;
  const load1 = power.data?.loadavg?.[0] ?? null;
  const cpuPct = load1 != null ? Math.round(clamp01(load1 / cpuCount) * 100) : null;
  const memPct = s.memory ? Math.round((s.memory.used_mb / Math.max(1, s.memory.total_mb)) * 100) : null;
  const battery = power.data?.supplies?.find((x) => x.type === "battery");
  const online = net.data?.online;

  if (sys.loading && !sys.data) {
    return <WidgetShell name={t("ambient.vitals.title")} tag={t("ambient.vitals.tag")} live><div style={{ padding: "var(--space-4)", textAlign: "center", color: "var(--th-text-4)", fontSize: "12px" }}>{t("ambient.loading")}…</div></WidgetShell>;
  }

  const rows = [
    cpuPct != null && { label: t("ambient.vitals.cpu"), pct: cpuPct, fill: "var(--gradient-gold)", text: `${num(cpuPct)}%`, color: "var(--th-gold-hi)" },
    memPct != null && { label: t("ambient.vitals.mem"), pct: memPct, fill: "var(--th-info-hi)", text: `${num(memPct)}%`, color: "var(--th-text-3)" },
  ].filter(Boolean) as Array<{ label: string; pct: number; fill: string; text: string; color: string }>;

  return (
    <WidgetShell name={t("ambient.vitals.title")} tag={t("ambient.vitals.tag")} live={!sys.error}>
      <div style={{ padding: "var(--space-2) var(--space-3)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
        {sys.error && <span style={{ fontSize: "11px", color: "var(--th-text-4)" }}>{t("ambient.offline")}</span>}
        {rows.map((r, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
            <span style={{ width: "56px", fontSize: "11px", color: "var(--th-text-3)" }}>{r.label}</span>
            <span style={{ flex: 1, height: "6px", borderRadius: "var(--radius-full)", background: "var(--th-fill-4)", overflow: "hidden" }}>
              <span style={{ display: "block", height: "100%", borderRadius: "var(--radius-full)", width: `${r.pct}%`, background: r.fill, transition: "width 900ms var(--th-expo)" }} />
            </span>
            <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", minWidth: "32px", color: r.color }}>{r.text}</span>
          </div>
        ))}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderTop: "1px solid var(--th-border)", paddingTop: "var(--space-2)", fontSize: "11px" }}>
          <span style={{ color: "var(--th-text-4)" }}>
            {t("ambient.vitals.net")} <span style={{ color: online ? "var(--th-success)" : "var(--th-error-hi)" }}>{online == null ? "—" : online ? t("ambient.vitals.online") : t("ambient.vitals.offlineNet")}</span>
          </span>
          {battery ? (
            <span style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", color: (battery.percent ?? 0) > 20 ? "var(--th-success)" : "var(--th-error-hi)" }}>
              {t("ambient.vitals.battery")} {num(battery.percent ?? 0)}%
            </span>
          ) : (
            <span style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", color: "var(--th-text-4)" }}>{t("ambient.vitals.acPower")}</span>
          )}
        </div>
      </div>
    </WidgetShell>
  );
}
