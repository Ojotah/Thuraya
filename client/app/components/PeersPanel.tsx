"use client";
import { useWs } from "../../src/lib/ws.tsx";
import { useI18n } from "../../src/i18n/index.tsx";

export function PeersPanel() {
  const { peers, resumed, historyLength, skyId, deviceId } = useWs();
  const { t } = useI18n();

  return (
    <section className="panel" aria-label={t("peersTitle")}>
      <h2>{t("peersTitle")}</h2>
      <p className="muted">
        {resumed && historyLength > 0 ? t("historyRestored", { count: historyLength }) : t("sessionNew")}
      </p>
      {peers.length === 0 && <span className="muted">{t("peersEmpty")}</span>}
      {peers.map((p) => (
        <div key={p.deviceId}>
          {p.deviceId} — {t(`profile_${p.deviceClass === "mobile" ? "mobile-companion" : p.deviceClass === "linux-desktop" ? "desktop-shell" : "other-desktop-shell"}`)}
        </div>
      ))}
      <details>
        <summary className="muted">{t("deviceIdLabel")} / {t("skyIdLabel")}</summary>
        <div className="log-list">
          <div>{t("deviceIdLabel")}: {deviceId}</div>
          <div>{t("skyIdLabel")}: {skyId}</div>
        </div>
      </details>
    </section>
  );
}
