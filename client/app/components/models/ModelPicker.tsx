"use client";
// Model picker (web-control.md §2.4), Phase 4: REAL.
// Renders the real registry + capabilities from the daemon's config snapshot (daemonConfig),
// marks the default and the per-sky pinned model, and switches via set_model (config-only, no
// code branch — invariant #1). An "auto" row reverts to routing.
import { useEffect, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { GlassCard } from "../ui/index.ts";

export function ModelPicker(): React.ReactElement {
  const { t, num } = useI18n();
  const { daemonConfig, callTool } = useWs();
  const registry = daemonConfig?.models?.registry ?? [];
  const caps = daemonConfig?.capabilities ?? {};
  const [pinned, setPinned] = useState<string | null>(daemonConfig?.models?.routing?.pinned ?? null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => { setPinned(daemonConfig?.models?.routing?.pinned ?? null); }, [daemonConfig?.models?.routing?.pinned]);

  const choose = async (modelId: string) => {
    setBusy(modelId);
    const r = await callTool("set_model", { modelId });
    setBusy(null);
    if (r.ok) setPinned(modelId === "auto" ? null : modelId);
  };

  return (
    <GlassCard>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "11px var(--space-4)", borderBlockEnd: "1px solid var(--th-border)" }}>
        <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "13px" }}>✦</span>
        <span style={{ fontSize: "13.5px", fontWeight: 600 }}>{t("models.title")}</span>
        <span style={{ marginInlineStart: "auto", fontSize: "10px", color: "var(--th-text-4)" }}>{t("models.perSkyNote")}</span>
      </div>
      <div style={{ padding: "var(--space-3) var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
        {registry.length === 0 && <span style={{ fontSize: "12px", color: "var(--th-text-4)" }}>{t("ambient.loading")}…</span>}

        <ModelRow id="auto" label={t("models.auto")} sub={t("models.autoSub")} active={!pinned} busy={busy === "auto"} onClick={() => void choose("auto")} />

        {registry.map((m) => {
          const cap = caps[m.id] ?? {};
          const isDefault = daemonConfig?.defaultModel === m.id;
          const badges = [
            m.free ? t("models.free") : (m.costPerToken ? `$${m.costPerToken}` : ""),
            cap.vision ?? m.vision ? t("models.vision") : "",
            `${t("models.reliability")}: ${cap.toolReliability ?? m.toolReliability ?? "—"}`,
            (cap.contextSize ?? m.contextSize) ? `${num(Math.round((cap.contextSize ?? m.contextSize ?? 0) / 1000))}k` : "",
          ].filter(Boolean);
          return (
            <ModelRow key={m.id} id={m.id} label={m.id} sub={badges.join(" · ")} active={pinned === m.id} isDefault={isDefault} busy={busy === m.id} onClick={() => void choose(m.id)} />
          );
        })}
      </div>
    </GlassCard>
  );
}

function ModelRow({ id, label, sub, active, isDefault, busy, onClick }: { id: string; label: string; sub: string; active?: boolean; isDefault?: boolean; busy?: boolean; onClick: () => void }): React.ReactElement {
  const { t } = useI18n();
  return (
    <button type="button" onClick={onClick} disabled={busy} className="th-interactive"
      style={{ display: "flex", flexDirection: "column", gap: "3px", textAlign: "start", padding: "var(--space-3)", borderRadius: "var(--radius-md)", background: active ? "var(--th-gold-wash-1)" : "var(--th-well)", border: `1px solid ${active ? "var(--th-border-gold)" : "var(--th-border)"}`, cursor: "pointer", opacity: busy ? 0.6 : 1 }}>
      <span style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
        <span aria-hidden style={{ color: active ? "var(--th-gold)" : "var(--th-text-4)" }}>{active ? "✦" : "○"}</span>
        <span dir={id === "auto" ? undefined : "ltr"} style={{ fontFamily: id === "auto" ? undefined : "var(--th-mono)", fontSize: "12.5px", fontWeight: 600, color: "var(--th-mist)" }}>{label}</span>
        {isDefault && <span style={{ fontSize: "9px", color: "var(--th-text-4)", border: "1px solid var(--th-border)", borderRadius: "8px", padding: "0 6px" }}>{t("models.default")}</span>}
      </span>
      <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", color: "var(--th-text-4)" }}>{sub}</span>
    </button>
  );
}
