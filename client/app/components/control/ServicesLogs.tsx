"use client";
// Services & logs panel (web-control.md §2.3), Phase 4: REAL.
// Live systemd units from list_services (scope toggle), real journal tail from service_logs, and
// start/stop/restart via service_control (system tier → confirm + passphrase card). Log lines are
// untrusted text, rendered plain.
import { useCallback, useEffect, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { GlassCard, Segmented } from "../ui/index.ts";

interface Service { unit: string; load: string; active: string; sub: string; description: string }
type Scope = "system" | "user";

export function ServicesLogs(): React.ReactElement {
  const { t, num } = useI18n();
  const { callTool } = useWs();
  const [scope, setScope] = useState<Scope>("system");
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [auto, setAuto] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadServices = useCallback(async () => {
    setLoading(true);
    const res = (await callTool("list_services", { scope })).content as { ok?: boolean; services?: Service[]; error?: string } | undefined;
    setLoading(false);
    if (!res || res.ok === false) { setError(res?.error ?? t("control.svcUnavailable")); setServices([]); return; }
    setError(null);
    setServices((res.services ?? []).filter((s) => s.active === "active" || s.active === "failed").slice(0, 200));
  }, [callTool, scope, t]);

  const loadLogs = useCallback(async (unit: string) => {
    const res = (await callTool("service_logs", { unit, lines: 60, scope })).content as { ok?: boolean; lines?: string[] } | undefined;
    setLogs(res?.lines ?? []);
  }, [callTool, scope]);

  useEffect(() => { void loadServices(); }, [loadServices]);
  useEffect(() => {
    if (!selected || !auto) return;
    const id = setInterval(() => void loadLogs(selected), 5000);
    return () => clearInterval(id);
  }, [selected, auto, loadLogs]);

  const control = async (action: "start" | "stop" | "restart") => {
    if (!selected) return;
    setBusy(true);
    await callTool("service_control", { unit: selected, action, scope });
    setBusy(false);
    void loadServices();
    void loadLogs(selected);
  };

  return (
    <GlassCard>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "11px var(--space-4)", borderBlockEnd: "1px solid var(--th-border)", gap: "var(--space-3)" }}>
        <span style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
          <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "13px" }}>✦</span>
          <span style={{ fontSize: "13.5px", fontWeight: 600 }}>{t("control.svcTitle")}</span>
        </span>
        <Segmented size="s" value={scope} onChange={(v) => setScope(v as Scope)} options={[{ value: "system", label: t("control.svcSystem") }, { value: "user", label: t("control.svcUser") }]} />
      </div>

      <div style={{ display: "flex", minBlockSize: "260px" }}>
        <div style={{ width: "46%", borderInlineEnd: "1px solid var(--th-border)", overflow: "auto", maxHeight: "320px" }}>
          {loading && <div style={{ padding: "var(--space-3)", color: "var(--th-text-4)", fontSize: "12px" }}>{t("ambient.loading")}…</div>}
          {error && <div style={{ padding: "var(--space-3)", color: "var(--th-text-4)", fontSize: "12px" }}>{error}</div>}
          {services.map((s) => (
            <button key={s.unit} type="button" onClick={() => { setSelected(s.unit); void loadLogs(s.unit); }} dir="ltr"
              className="th-interactive"
              style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", width: "100%", textAlign: "start", padding: "6px var(--space-3)", background: selected === s.unit ? "var(--th-gold-wash-1)" : "transparent", border: "none", borderBlockEnd: "1px solid var(--th-border)", cursor: "pointer" }}>
              <span aria-hidden style={{ width: "6px", height: "6px", borderRadius: "50%", background: s.active === "active" ? "var(--th-success-hi)" : "var(--th-error-hi)", flexShrink: 0 }} />
              <span style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", color: "var(--th-mist)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.unit.replace(/\.service$/, "")}</span>
            </button>
          ))}
        </div>

        <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
          {selected ? (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", padding: "var(--space-2) var(--space-3)", borderBlockEnd: "1px solid var(--th-border)", flexWrap: "wrap" }}>
                <button type="button" disabled={busy} onClick={() => void control("start")} className="th-interactive" style={ctlBtn("var(--th-success-hi)")}>{t("control.svcStart")}</button>
                <button type="button" disabled={busy} onClick={() => void control("stop")} className="th-interactive" style={ctlBtn("var(--th-tier3-text)")}>{t("control.svcStop")}</button>
                <button type="button" disabled={busy} onClick={() => void control("restart")} className="th-interactive" style={ctlBtn("var(--th-gold)")}>{t("control.svcRestart")}</button>
                <label style={{ marginInlineStart: "auto", fontSize: "10px", color: "var(--th-text-4)", display: "flex", alignItems: "center", gap: "4px" }}>
                  <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> {t("control.svcAutoRefresh")}
                </label>
              </div>
              <pre dir="ltr" style={{ margin: 0, padding: "var(--space-3)", overflow: "auto", maxHeight: "260px", fontFamily: "var(--th-mono)", fontSize: "10.5px", lineHeight: 1.6, color: "var(--th-text-3)", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                {logs.length ? logs.join("\n") : t("control.svcNoLogs")}
              </pre>
            </>
          ) : (
            <div style={{ padding: "var(--space-5)", color: "var(--th-text-4)", fontSize: "12px" }}>{t("control.svcSelect")}</div>
          )}
        </div>
      </div>
    </GlassCard>
  );
}

function ctlBtn(color: string): React.CSSProperties {
  return { background: "transparent", border: `1px solid ${color}`, color, borderRadius: "var(--radius-sm)", padding: "3px 10px", fontSize: "11px", cursor: "pointer" };
}
