"use client";
// Peers/session surface (S-75): restyled as star chips over a glass card, keeping the existing
// ws-wired behavior (session resume line + peer list + deviceId/skyId detail) unchanged.
import { useWs } from "../../src/lib/ws.tsx";
import { useI18n } from "../../src/i18n/index.tsx";
import { GlassCard, Chip } from "./ui/index.ts";

export function PeersPanel(): React.ReactElement {
  const { peers, resumed, historyLength, skyId, deviceId } = useWs();
  const { t } = useI18n();

  return (
    <GlassCard as="section" deep aria-label={t("peersTitle")} style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
      <h2 style={{ margin: 0, fontSize: "var(--text-title)" }}>{t("peersTitle")}</h2>
      <p style={{ margin: 0, fontSize: "13px", color: "var(--text-tertiary)" }}>
        {resumed && historyLength > 0 ? t("historyRestored", { count: historyLength }) : t("sessionNew")}
      </p>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)" }}>
        {peers.length === 0 && <span style={{ fontSize: "13px", color: "var(--text-faint)" }}>{t("peersEmpty")}</span>}
        {peers.map((p) => (
          <Chip key={p.deviceId} tone="gold" title={p.deviceId}>
            {t(`profile_${p.deviceClass === "mobile" ? "mobile-companion" : p.deviceClass === "linux-desktop" ? "desktop-shell" : "other-desktop-shell"}`)}
          </Chip>
        ))}
      </div>

      <details>
        <summary style={{ cursor: "pointer", fontSize: "13px", color: "var(--text-tertiary)" }}>
          {t("deviceIdLabel")} / {t("skyIdLabel")}
        </summary>
        <div dir="ltr" style={{ marginTop: "var(--space-2)", display: "flex", flexDirection: "column", gap: "4px", fontFamily: "var(--th-mono)", fontSize: "11px", color: "var(--text-tertiary)", textAlign: "start" }}>
          <div>{t("deviceIdLabel")}: {deviceId}</div>
          <div>{t("skyIdLabel")}: {skyId}</div>
        </div>
      </details>
    </GlassCard>
  );
}
