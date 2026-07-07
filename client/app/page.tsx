"use client";
import { I18nProvider } from "../src/i18n/index.tsx";
import { WsProvider, useWs } from "../src/lib/ws.tsx";
import { ToastProvider } from "./components/ui/Toast.tsx";
import { FusionProvider } from "../src/perception/react.tsx";
import { SkyShell } from "./components/shell/SkyShell.tsx";
import MobileShell from "./components/mobile/MobileShell.tsx";
import ConfirmHost from "./components/confirm/ConfirmHost.tsx";
import { useEarcons } from "../src/lib/useEarcons.ts";

export default function Page() {
  return (
    <I18nProvider>
      <WsProvider>
        <ToastProvider>
          {/* Perception engines (P7-P10, §4.3) — voice/camera/gesture surfaces read from here. */}
          <FusionProvider>
            {/* Phase 5: earcons bridge — plays the glass sounds on state transitions. */}
            <EarconsBridge />
            <Shell />
            {/* Tier dialogs overlay whichever shell is active. */}
            <ConfirmHost />
          </FusionProvider>
        </ToastProvider>
      </WsProvider>
    </I18nProvider>
  );
}

function EarconsBridge(): null {
  useEarcons();
  return null;
}

function Shell() {
  const { profile } = useWs();
  // Mobile companion is a distinct, chat-first experience — never the spatial sky (§10.1).
  if (profile === "mobile-companion") return <MobileShell />;
  return <SkyShell />;
}
