"use client";
import { I18nProvider } from "../src/i18n/index.tsx";
import { WsProvider, useWs } from "../src/lib/ws.tsx";
import { ToastProvider } from "./components/ui/Toast.tsx";
import { FusionProvider } from "../src/perception/react.tsx";
import { SkyShell } from "./components/shell/SkyShell.tsx";
import MobileShell from "./components/mobile/MobileShell.tsx";
import ConfirmHost from "./components/confirm/ConfirmHost.tsx";

export default function Page() {
  return (
    <I18nProvider>
      <WsProvider>
        <ToastProvider>
          {/* Perception engines (P7-P10, §4.3) — voice/camera/gesture surfaces read from here. */}
          <FusionProvider>
            <Shell />
            {/* Tier dialogs overlay whichever shell is active. */}
            <ConfirmHost />
          </FusionProvider>
        </ToastProvider>
      </WsProvider>
    </I18nProvider>
  );
}

function Shell() {
  const { profile } = useWs();
  // Mobile companion is a distinct, chat-first experience — never the spatial sky (§10.1).
  if (profile === "mobile-companion") return <MobileShell />;
  return <SkyShell />;
}
