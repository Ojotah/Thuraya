"use client";
import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { TransportProvider, useTransport } from "./transport/TransportContext.tsx";
import { SessionStore, getInitialState } from "./session/store.ts";
import { SessionController } from "./session/controller.ts";
import type { WsContextValue } from "./session/types.ts";

// Re-export all types so consuming files do not break their imports.
export type {
  ShellProfile,
  ConnStatus,
  ChatEntry,
  ConfirmRequest,
  TurnEvent,
  StarEventEntry,
  Notice,
  SensorLogEntry,
  ElicitRequest,
  SpeechPayload,
  DaemonClientConfig,
  UiToolResult,
  PeerInfo,
} from "./session/types.ts";

const WsContext = createContext<{ store: SessionStore; controller: SessionController } | null>(null);

const DEFAULT_WS_URL =
  (typeof process !== "undefined" && process.env.NEXT_PUBLIC_THURAYA_WS_URL) || "ws://127.0.0.1:8888";

export function WsProvider({ children }: { children: ReactNode }) {
  return (
    <TransportProvider>
      <WsStateProvider>
        {children}
      </WsStateProvider>
    </TransportProvider>
  );
}

function WsStateProvider({ children }: { children: ReactNode }) {
  const transport = useTransport();

  const { store, controller } = useMemo(() => {
    const s = new SessionStore(getInitialState());
    const c = new SessionController(transport, s);
    return { store: s, controller: c };
  }, [transport]);

  useEffect(() => {
    const wsUrl = window.localStorage.getItem("thuraya.wsUrl") || DEFAULT_WS_URL;
    const envToken = (typeof process !== "undefined" && process.env.NEXT_PUBLIC_THURAYA_TOKEN) || "";
    const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
    const token = window.localStorage.getItem("thuraya.token") || envToken || (isLocal ? "dev-pairing-token" : "");

    controller.connect(wsUrl, token);

    return () => {
      controller.disconnect();
    };
  }, [controller]);

  return <WsContext.Provider value={{ store, controller }}>{children}</WsContext.Provider>;
}

export function useWs(): WsContextValue {
  const ctx = useContext(WsContext);
  if (!ctx) throw new Error("useWs() called outside <WsProvider>");

  const state = useSyncExternalStore(ctx.store.subscribe, ctx.store.getSnapshot, ctx.store.getSnapshot);

  return useMemo(() => ({
    ...state,
    respondElicit: ctx.controller.respondElicit,
    clearSpeech: ctx.controller.clearSpeech,
    pushNotice: ctx.controller.pushNotice,
    dismissNotice: ctx.controller.dismissNotice,
    dismissStarEvent: ctx.controller.dismissStarEvent,
    clearTurnError: ctx.controller.clearTurnError,
    clearMessages: ctx.controller.clearMessages,
    setWsUrl: ctx.controller.setWsUrl,
    setToken: ctx.controller.setToken,
    stopChat: ctx.controller.stopChat,
    sendChat: ctx.controller.sendChat,
    callTool: ctx.controller.callTool,
    setConfig: ctx.controller.setConfig,
    fileUrl: ctx.controller.fileUrl,
    proxyUrl: ctx.controller.proxyUrl,
    switchSky: ctx.controller.switchSky,
    createSky: ctx.controller.createSky,
    deleteSky: ctx.controller.deleteSky,
    closeStarOnServer: ctx.controller.closeStarOnServer,
    respondConfirm: ctx.controller.respondConfirm,
    sendSensorSample: ctx.controller.sendSensorSample,
    reportFidelity: ctx.controller.reportFidelity,
    sendRaw: ctx.controller.sendRaw,
    onFrame: ctx.controller.onFrame,
  }), [state, ctx.controller]);
}
