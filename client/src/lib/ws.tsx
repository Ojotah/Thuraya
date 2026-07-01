// The client's transport connection (§10 P4). Sends the "hello" handshake (device class +
// sensors, §10.1), tracks session/profile/peers, exposes chat + confirmation round-trip +
// sensor-stream + raw-frame passthrough (for the WebRTC signaling panel).
"use client";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { detectDeviceClass, detectSensors, getOrCreateDeviceId, type DeviceClass } from "./device.ts";

export type ShellProfile = "desktop-shell" | "other-desktop-shell" | "mobile-companion";
export type ConnStatus = "connecting" | "open" | "auth-failed" | "closed" | "error";

export interface ChatEntry {
  role: "user" | "assistant";
  text: string;
}

export interface ConfirmRequest {
  requestId: string;
  request: {
    tool: string;
    tier: "read" | "reversible" | "destructive" | "system";
    summary: string;
    requiresPassphrase: boolean;
    untrusted?: boolean;
    cost?: { estTokens: number; estCost: number; reason: string };
  };
}

export interface SensorLogEntry {
  fromDevice: string;
  sensor: string;
  sample: unknown;
  ts: number;
}

export interface PeerInfo {
  deviceId: string;
  deviceClass: DeviceClass;
}

interface WsContextValue {
  status: ConnStatus;
  deviceId: string | null;
  deviceClass: DeviceClass | null;
  skyId: string | null;
  profile: ShellProfile | null;
  resumed: boolean;
  historyLength: number;
  peers: PeerInfo[];
  messages: ChatEntry[];
  pendingConfirm: ConfirmRequest | null;
  sensorLog: SensorLogEntry[];
  wsUrl: string;
  setWsUrl: (u: string) => void;
  token: string;
  setToken: (t: string) => void;
  sendChat: (text: string) => void;
  respondConfirm: (requestId: string, confirmed: boolean, confidence: number) => void;
  sendSensorSample: (sensor: string, sample: unknown) => void;
  reportFidelity: (mode: string, tier: string) => void;
  sendRaw: (obj: unknown) => void;
  onFrame: (cb: (frame: Record<string, unknown>) => void) => () => void;
}

const WsContext = createContext<WsContextValue | null>(null);

const DEFAULT_WS_URL =
  (typeof process !== "undefined" && process.env.NEXT_PUBLIC_THURAYA_WS_URL) || "ws://127.0.0.1:8888";

export function WsProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<ConnStatus>("connecting");
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [deviceClass, setDeviceClass] = useState<DeviceClass | null>(null);
  const [skyId, setSkyId] = useState<string | null>(null);
  const [profile, setProfile] = useState<ShellProfile | null>(null);
  const [resumed, setResumed] = useState(false);
  const [historyLength, setHistoryLength] = useState(0);
  const [peers, setPeers] = useState<PeerInfo[]>([]);
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [pendingConfirm, setPendingConfirm] = useState<ConfirmRequest | null>(null);
  const [sensorLog, setSensorLog] = useState<SensorLogEntry[]>([]);
  const [wsUrl, setWsUrlState] = useState(DEFAULT_WS_URL);
  const [token, setTokenState] = useState("");

  const wsRef = useRef<WebSocket | null>(null);
  const listenersRef = useRef(new Set<(frame: Record<string, unknown>) => void>());
  const skyIdRef = useRef<string | null>(null); // avoids stale-closure skyId inside the onmessage handler

  useEffect(() => {
    setWsUrlState(window.localStorage.getItem("thuraya.wsUrl") || DEFAULT_WS_URL);
    setTokenState(window.localStorage.getItem("thuraya.token") || "");
  }, []);

  const setWsUrl = (u: string) => {
    setWsUrlState(u);
    window.localStorage.setItem("thuraya.wsUrl", u);
  };
  const setToken = (t: string) => {
    setTokenState(t);
    window.localStorage.setItem("thuraya.token", t);
  };

  // (re)connect whenever the URL or token changes.
  useEffect(() => {
    if (!wsUrl) return;
    const id = getOrCreateDeviceId();
    const cls = detectDeviceClass();
    setDeviceId(id);
    setDeviceClass(cls);

    setStatus("connecting");
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: "hello",
          deviceId: id,
          deviceClass: cls,
          sensors: detectSensors(),
          skyId: window.localStorage.getItem("thuraya.skyId") || undefined,
          token,
        }),
      );
    };

    ws.onmessage = (ev) => {
      const frame = JSON.parse(ev.data) as Record<string, unknown>;
      for (const cb of listenersRef.current) cb(frame);

      const channel = frame.channel as string | undefined;
      const eventKind = frame.event as string | undefined;
      const payload = (frame.payload ?? {}) as Record<string, unknown>;

      if (channel === "session") {
        if (eventKind === "error") {
          setStatus("auth-failed");
          return;
        }
        setStatus("open");
        setSkyId(payload.skyId as string);
        skyIdRef.current = payload.skyId as string;
        window.localStorage.setItem("thuraya.skyId", payload.skyId as string);
        setResumed(!!payload.resumed);
        setHistoryLength((payload.historyLength as number) ?? 0);
        setPeers((payload.peers as PeerInfo[]) ?? []);
        const history = (payload.history as { role: string; content: string }[]) ?? [];
        setMessages(
          history
            .filter((m) => m.role === "user" || m.role === "assistant")
            .map((m) => ({ role: m.role as "user" | "assistant", text: m.content })),
        );
        return;
      }
      if (channel === "profile") {
        setProfile(payload.profile as ShellProfile);
        return;
      }
      if (channel === "confirm" && eventKind === "update") {
        setPendingConfirm(payload as unknown as ConfirmRequest);
        return;
      }
      if (channel === "sensor" && eventKind === "delta") {
        setSensorLog((log) => [...log.slice(-49), { ...(payload as Omit<SensorLogEntry, "ts">), ts: Date.now() }]);
        return;
      }
      if (channel === "turn" && eventKind === "done") {
        setMessages((m) => [...m, { role: "assistant", text: (payload.text as string) ?? "" }]);
        return;
      }
    };

    ws.onclose = (ev) => {
      setStatus(ev.code === 4001 ? "auth-failed" : "closed");
    };
    ws.onerror = () => setStatus("error");

    return () => ws.close();
  }, [wsUrl, token]);

  const sendRaw = (obj: unknown) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify(obj));
  };

  const sendChat = (text: string) => {
    setMessages((m) => [...m, { role: "user", text }]);
    sendRaw({ type: "chat", text, modality: "text", skyId: skyIdRef.current });
  };

  const respondConfirm = (requestId: string, confirmed: boolean, confidence: number) => {
    sendRaw({ type: "confirm-response", requestId, confirmed, confidence });
    setPendingConfirm(null);
  };

  const sendSensorSample = (sensor: string, sample: unknown) => sendRaw({ type: "sensor", sensor, sample });
  const reportFidelity = (mode: string, tier: string) => sendRaw({ type: "fidelity", fidelityMode: mode, fidelityTier: tier });

  const onFrame = (cb: (frame: Record<string, unknown>) => void) => {
    listenersRef.current.add(cb);
    return () => listenersRef.current.delete(cb);
  };

  const value = useMemo<WsContextValue>(
    () => ({
      status,
      deviceId,
      deviceClass,
      skyId,
      profile,
      resumed,
      historyLength,
      peers,
      messages,
      pendingConfirm,
      sensorLog,
      wsUrl,
      setWsUrl,
      token,
      setToken,
      sendChat,
      respondConfirm,
      sendSensorSample,
      reportFidelity,
      sendRaw,
      onFrame,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [status, deviceId, deviceClass, skyId, profile, resumed, historyLength, peers, messages, pendingConfirm, sensorLog, wsUrl, token],
  );

  return <WsContext.Provider value={value}>{children}</WsContext.Provider>;
}

export function useWs(): WsContextValue {
  const v = useContext(WsContext);
  if (!v) throw new Error("useWs() called outside <WsProvider>");
  return v;
}
