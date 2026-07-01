"use client";
import { I18nProvider, useI18n } from "../src/i18n/index.tsx";
import { WsProvider, useWs } from "../src/lib/ws.tsx";
import { ChatPanel } from "./components/ChatPanel.tsx";
import { ConfirmModal } from "./components/ConfirmModal.tsx";
import { SettingsPanel } from "./components/SettingsPanel.tsx";
import { SensorPanel } from "./components/SensorPanel.tsx";
import { WebRtcPanel } from "./components/WebRtcPanel.tsx";
import { PeersPanel } from "./components/PeersPanel.tsx";

export default function Page() {
  return (
    <I18nProvider>
      <WsProvider>
        <Shell />
      </WsProvider>
    </I18nProvider>
  );
}

function Shell() {
  const { t } = useI18n();
  const { status, profile } = useWs();

  return (
    <div className="app-shell">
      <header className="topbar">
        <strong>{t("appTitle")}</strong>
        <span className="status-pill" data-status={status}>
          {status === "open" ? t("connected") : status === "connecting" ? t("connecting") : status === "auth-failed" ? t("authFailed") : t("disconnected")}
        </span>
        {profile && <span className="muted">{t(`profile_${profile}`)}</span>}
      </header>

      <div className="main-layout" data-profile={profile ?? "unknown"}>
        <ChatPanel />
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <SettingsPanel />
          <PeersPanel />
          <SensorPanel />
          <WebRtcPanel />
        </div>
      </div>

      <ConfirmModal />
    </div>
  );
}
