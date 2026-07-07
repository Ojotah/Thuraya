"use client";
// Network / disk / power stack (web-control.md §2.3), Phase 4: REAL.
// Live network_status / disk_status / power_status; power buttons call power_action (system tier,
// critical-styled → confirm + passphrase card).
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { GlassCard } from "../ui/index.ts";
import { useWidgetData } from "../widgets-ambient/useWidgetData.ts";

interface Net { ok?: boolean; interfaces?: Array<{ name: string; state: string; addresses: string[] }>; gateway?: string | null; online?: boolean }
interface Disk { ok?: boolean; mounts?: Array<{ target: string; fstype: string; size_bytes: number; used_bytes: number }> }
interface Power { ok?: boolean; supplies?: Array<{ type: string; percent?: number; status?: string; online?: boolean }>; on_battery?: boolean; uptime_seconds?: number | null; loadavg?: number[] | null }

function gb(bytes: number, num: (n: number, mono?: boolean) => string): string { return `${num(Math.round(bytes / 1e9), true)} GB`; }

export function NetDiskPower(): React.ReactElement {
  const { t, num } = useI18n();
  const { callTool } = useWs();
  const net = useWidgetData<Net>("network_status", {}, 15000);
  const disk = useWidgetData<Disk>("disk_status", {}, 60000);
  const power = useWidgetData<Power>("power_status", {}, 30000);

  const doPower = (action: "suspend" | "reboot" | "poweroff") => void callTool("power_action", { action });
  const uptime = power.data?.uptime_seconds;

  return (
    <GlassCard style={{ display: "flex", flexDirection: "column" }}>
      {/* Network */}
      <Section title={t("control.netTitle")}>
        {net.error && <Muted text={t("ambient.offline")} />}
        {net.data?.interfaces?.filter((i) => i.addresses.length > 0).map((i) => (
          <Row key={i.name} label={<span dir="ltr" style={mono}>{i.name}</span>} value={<span dir="ltr" style={{ ...mono, color: i.state === "UP" ? "var(--th-success)" : "var(--th-text-4)" }}>{i.addresses[0]}</span>} />
        ))}
        {net.data && <Row label={t("control.netGateway")} value={<span dir="ltr" style={mono}>{net.data.gateway ?? "—"}</span>} />}
        {net.data && <Row label={t("control.netStatus")} value={<span style={{ color: net.data.online ? "var(--th-success)" : "var(--th-error-hi)" }}>{net.data.online ? t("ambient.vitals.online") : t("ambient.vitals.offlineNet")}</span>} />}
      </Section>

      {/* Disk */}
      <Section title={t("control.diskTitle")}>
        {disk.error && <Muted text={t("ambient.offline")} />}
        {disk.data?.mounts?.slice(0, 5).map((m) => {
          const pct = Math.round((m.used_bytes / Math.max(1, m.size_bytes)) * 100);
          return (
            <div key={m.target} style={{ marginBlockEnd: "6px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10.5px", color: "var(--th-text-3)" }}>
                <span dir="ltr" style={mono}>{m.target}</span>
                <span style={mono}>{gb(m.used_bytes, num)} / {gb(m.size_bytes, num)}</span>
              </div>
              <span style={{ display: "block", height: "5px", borderRadius: "var(--radius-full)", background: "var(--th-fill-4)", overflow: "hidden", marginTop: "3px" }}>
                <span style={{ display: "block", height: "100%", width: `${pct}%`, background: pct > 90 ? "var(--th-error-hi)" : "var(--th-success-hi)" }} />
              </span>
            </div>
          );
        })}
      </Section>

      {/* Power */}
      <Section title={t("control.powerTitle")}>
        {power.data?.supplies?.filter((s) => s.type === "battery").map((b, i) => (
          <Row key={i} label={t("ambient.vitals.battery")} value={<span style={mono}>{num(b.percent ?? 0)}% · {b.status}</span>} />
        ))}
        {uptime != null && <Row label={t("control.powerUptime")} value={<span style={mono}>{num(Math.floor(uptime / 3600))}h</span>} />}
        {power.data?.loadavg && <Row label={t("control.powerLoad")} value={<span dir="ltr" style={mono}>{power.data.loadavg.map((l) => l.toFixed(2)).join(" ")}</span>} />}
        <div style={{ display: "flex", gap: "6px", marginTop: "var(--space-2)" }}>
          <button type="button" onClick={() => doPower("suspend")} className="th-interactive" style={powerBtn("var(--th-gold)")}>{t("control.powerSuspend")}</button>
          <button type="button" onClick={() => doPower("reboot")} className="th-interactive" style={powerBtn("var(--th-tier3-text)")}>{t("control.powerReboot")}</button>
          <button type="button" onClick={() => doPower("poweroff")} className="th-interactive" style={powerBtn("var(--th-tier4-text, var(--th-error-hi))")}>{t("control.powerOff")}</button>
        </div>
      </Section>
    </GlassCard>
  );
}

const mono: React.CSSProperties = { fontFamily: "var(--th-mono)", fontSize: "10.5px" };
function Section({ title, children }: { title: string; children: React.ReactNode }): React.ReactElement {
  return (
    <div style={{ padding: "var(--space-3) var(--space-4)", borderBlockEnd: "1px solid var(--th-border)" }}>
      <div style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", letterSpacing: ".16em", color: "var(--th-text-4)", marginBlockEnd: "var(--space-2)" }}>{title}</div>
      {children}
    </div>
  );
}
function Row({ label, value }: { label: React.ReactNode; value: React.ReactNode }): React.ReactElement {
  return <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11.5px", color: "var(--th-text-3)", padding: "2px 0" }}><span>{label}</span><span>{value}</span></div>;
}
function Muted({ text }: { text: string }): React.ReactElement { return <span style={{ fontSize: "11px", color: "var(--th-text-4)" }}>{text}</span>; }
function powerBtn(color: string): React.CSSProperties {
  return { flex: 1, background: "transparent", border: `1px solid ${color}`, color, borderRadius: "var(--radius-sm)", padding: "5px", fontSize: "11px", cursor: "pointer" };
}
