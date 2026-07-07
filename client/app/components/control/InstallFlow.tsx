"use client";
// Package-install flow (web-control.md §2.3), Phase 4: REAL.
// Search packages (manage_package action=search, read tier), then install/remove (reversible →
// confirm card). Every stage reflects a real daemon call + its output; no scripted stages.
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { GlassCard, SearchPill } from "../ui/index.ts";

type Backend = "auto" | "apt" | "flatpak" | "snap";

export function InstallFlow(): React.ReactElement {
  const { t } = useI18n();
  const { callTool } = useWs();
  const [query, setQuery] = useState("");
  const [backend, setBackend] = useState<Backend>("auto");
  const [results, setResults] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null);

  const search = async () => {
    if (!query.trim()) return;
    setBusy(true); setOutcome(null);
    const res = (await callTool("manage_package", { action: "search", package: query, backend })).content as Record<string, unknown> | undefined;
    setBusy(false);
    setResults(res ? JSON.stringify(res, null, 2) : t("control.installNoResults"));
  };
  const act = async (action: "install" | "remove") => {
    if (!query.trim()) return;
    setBusy(true);
    const r = await callTool("manage_package", { action, package: query, backend });
    setBusy(false);
    setOutcome({ ok: r.ok, text: r.ok ? t("control.installDone", { pkg: query }) : (r.error ?? t("control.installFailed")) });
  };

  return (
    <GlassCard>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "11px var(--space-4)", borderBlockEnd: "1px solid var(--th-border)" }}>
        <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "13px" }}>✦</span>
        <span style={{ fontSize: "13.5px", fontWeight: 600 }}>{t("control.installTitle")}</span>
      </div>
      <div style={{ padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
        <form onSubmit={(e) => { e.preventDefault(); void search(); }} style={{ display: "flex", gap: "var(--space-2)" }}>
          <SearchPill placeholder={t("control.installSearch")} value={query} onChange={(e) => setQuery(e.target.value)} style={{ flex: 1 }} />
          <select value={backend} onChange={(e) => setBackend(e.target.value as Backend)} style={{ background: "var(--th-well)", border: "1px solid var(--th-border)", borderRadius: "var(--radius-sm)", color: "var(--text-primary)", fontSize: "12px", padding: "0 8px" }}>
            {(["auto", "apt", "flatpak", "snap"] as Backend[]).map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </form>
        <div style={{ display: "flex", gap: "var(--space-2)" }}>
          <button type="button" disabled={busy} onClick={() => void search()} className="th-interactive" style={btn("var(--th-info-hi)")}>{t("control.installSearchBtn")}</button>
          <button type="button" disabled={busy} onClick={() => void act("install")} className="th-interactive" style={btn("var(--th-success-hi)")}>{t("control.installInstall")}</button>
          <button type="button" disabled={busy} onClick={() => void act("remove")} className="th-interactive" style={btn("var(--th-tier3-text)")}>{t("control.installRemove")}</button>
        </div>
        {busy && <span style={{ fontSize: "12px", color: "var(--th-text-4)" }}>{t("control.installWorking")}…</span>}
        {outcome && <div style={{ fontSize: "12.5px", color: outcome.ok ? "var(--th-success)" : "var(--th-error-hi)" }}>{outcome.text}</div>}
        {results && <pre dir="ltr" style={{ margin: 0, maxHeight: "200px", overflow: "auto", background: "var(--th-well)", borderRadius: "var(--radius-sm)", padding: "var(--space-3)", fontFamily: "var(--th-mono)", fontSize: "10.5px", lineHeight: 1.6, color: "var(--th-text-3)", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{results}</pre>}
      </div>
    </GlassCard>
  );
}

function btn(color: string): React.CSSProperties {
  return { background: "transparent", border: `1px solid ${color}`, color, borderRadius: "var(--radius-sm)", padding: "5px 14px", fontSize: "12px", cursor: "pointer" };
}
