"use client";
// Clock (live) — الجدي / ALGEDI · CLOCK (terminal-widgets.md §2.3.3). Genuinely live: 1s tick
// drives the analog hands, the local digital readout, and two world-time rows.
import { useEffect, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { WidgetShell } from "./WidgetShell.tsx";

function hand(angleDeg: number, len: number): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: Math.round((38 + Math.cos(rad) * len) * 10) / 10, y: Math.round((38 + Math.sin(rad) * len) * 10) / 10 };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

// Phase 4: real world-zone time via IANA tz names from config (widgets.clock.zones).
function zoneTime(now: Date, tz: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
  } catch {
    return "—";
  }
}
function zoneLabel(tz: string): string {
  return tz.split("/").pop()?.replace(/_/g, " ") ?? tz;
}

export function Clock(): React.ReactElement {
  const { t, num } = useI18n();
  const { daemonConfig } = useWs();
  const zones = daemonConfig?.widgets?.clock?.zones ?? ["Asia/Tokyo", "America/New_York"];
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const h = now.getHours();
  const m = now.getMinutes();
  const s = now.getSeconds();
  const hourAngle = (h % 12) * 30 + m * 0.5;
  const minAngle = m * 6;
  const secAngle = s * 6;
  const hourP = hand(hourAngle, 17);
  const minP = hand(minAngle, 24);
  const secP = hand(secAngle, 28);

  const clockText = num(`${pad2(h)}:${pad2(m)}`);
  const worldZones = zones.slice(0, 3).map((tz) => ({ label: zoneLabel(tz), time: zoneTime(now, tz) }));

  return (
    <WidgetShell name={t("ambient.clock.title")} tag={t("ambient.clock.tag")} live>
      <div style={{ padding: "var(--space-2) var(--space-3)", display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
        <svg width={76} height={76} viewBox="0 0 76 76" aria-hidden>
          <circle cx={38} cy={38} r={34} fill="rgba(2,11,34,.5)" stroke="rgba(255,255,255,.14)" strokeWidth={1} />
          <circle cx={38} cy={6.5} r={1.4} fill="var(--th-gold-mid)" />
          <circle cx={69.5} cy={38} r={1.1} fill="var(--th-text-4)" />
          <circle cx={38} cy={69.5} r={1.1} fill="var(--th-text-4)" />
          <circle cx={6.5} cy={38} r={1.1} fill="var(--th-text-4)" />
          <line x1={38} y1={38} x2={hourP.x} y2={hourP.y} stroke="var(--th-gold-hi)" strokeWidth={3} strokeLinecap="round" />
          <line x1={38} y1={38} x2={minP.x} y2={minP.y} stroke="var(--th-mist)" strokeWidth={2} strokeLinecap="round" />
          <line x1={38} y1={38} x2={secP.x} y2={secP.y} stroke="var(--th-gold)" strokeWidth={1} strokeLinecap="round" />
          <circle cx={38} cy={38} r={2.2} fill="var(--th-gold)" />
        </svg>
        <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
          <div style={{ fontFamily: "var(--th-mono)", fontSize: "22px", fontWeight: 700, color: "var(--text-primary)" }}>
            {clockText}
          </div>
          {worldZones.map((wz, i) => (
            <div key={i} style={{ fontSize: "10.5px", color: "var(--th-text-4)" }}>
              {wz.label} <span dir="ltr" style={{ fontFamily: "var(--th-mono)", color: "var(--th-text-3)" }}>{num(wz.time)}</span>
            </div>
          ))}
        </div>
      </div>
    </WidgetShell>
  );
}
