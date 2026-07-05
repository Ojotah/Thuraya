// The client's transport connection (§10 P4). Sends the "hello" handshake (device class +
// sensors, §10.1), tracks session/profile/peers, exposes chat + confirmation round-trip +
// sensor-stream + raw-frame passthrough (for the WebRTC signaling panel).
"use client";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { StarEvent } from "@thuraya/shared";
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
    // D29: the daemon already sends these; widen the type so tier dialogs / script preview
    // can render a params summary and know the originating sky.
    params?: unknown;
    skyId?: string;
    script?: string;
  };
}

/** Per-turn activity items parsed from `turn/update` frames (previously dropped). */
export interface TurnEvent {
  kind: "tool" | "cost";
  toolResult?: unknown;
  /** A deterministically-derived visualization envelope (daemon viz/map.ts), when the tool
      output maps to a widget. Rendered live by the chat star (P6-ENVELOPE-1). */
  visualization?: unknown;
  costEstimate?: { tokens: number; cost: number; model?: string; gated?: boolean };
  ts: number;
}

/**
 * A star-lifecycle event received on the stream (Phase 1 contract). The MODEL decided this —
 * the daemon validated it against the frozen star-event schema and the sky shell renders it.
 * `seq` is a client-side monotonic id so consumers can apply each event exactly once.
 */
export interface StarEventEntry {
  seq: number;
  event: StarEvent;
  ts: number;
}

/** A passive tier-1/read notice (feeds the notification center + tier-1 toasts). */
export interface Notice {
  id: string;
  text: string;
  tier?: string;
  ts: number;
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
  skies: { id: string; label: string }[];
  initialStars: Record<string, unknown>[];
  messages: ChatEntry[];
  pendingConfirm: ConfirmRequest | null;
  sensorLog: SensorLogEntry[];
  turnEvents: TurnEvent[];
  starEvents: StarEventEntry[];
  turnError: string | null;
  turnActive: boolean;
  notices: Notice[];
  pushNotice: (text: string, tier?: string) => void;
  dismissNotice: (id: string) => void;
  dismissStarEvent: (seq: number) => void;
  clearTurnError: () => void;
  clearMessages: () => void;
  wsUrl: string;
  setWsUrl: (u: string) => void;
  token: string;
  setToken: (t: string) => void;
  sendChat: (text: string) => void;
  switchSky: (id: string) => void;
  createSky: () => void;
  deleteSky: (id: string) => void;
  respondConfirm: (requestId: string, confirmed: boolean, confidence: number, passphrase?: string) => void;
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
  const [skies, setSkies] = useState<{ id: string; label: string }[]>([]);
  const [initialStars, setInitialStars] = useState<Record<string, unknown>[]>([]);
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [pendingConfirm, setPendingConfirm] = useState<ConfirmRequest | null>(null);
  const [sensorLog, setSensorLog] = useState<SensorLogEntry[]>([]);
  const [turnEvents, setTurnEvents] = useState<TurnEvent[]>([]);
  const [starEvents, setStarEvents] = useState<StarEventEntry[]>([]);
  const starSeqRef = useRef(0);
  const [turnError, setTurnError] = useState<string | null>(null);
  const [turnActive, setTurnActive] = useState(false);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [wsUrl, setWsUrlState] = useState(DEFAULT_WS_URL);
  const [token, setTokenState] = useState("");

  const wsRef = useRef<WebSocket | null>(null);
  const listenersRef = useRef(new Set<(frame: Record<string, unknown>) => void>());
  const skyIdRef = useRef<string | null>(null); 
  const intentionalCloseRef = useRef(false); 
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const backoffRef = useRef(0);
  const noticeSeqRef = useRef(0);
  const [reconnectNonce, setReconnectNonce] = useState(0);

  const pushNotice = (text: string, tier?: string) => {
    const id = `n${noticeSeqRef.current++}`;
    setNotices((ns) => [...ns.slice(-49), { id, text, tier, ts: Date.now() }]);
  };
  const dismissNotice = (id: string) => setNotices((ns) => ns.filter((n) => n.id !== id));
  const dismissStarEvent = (seq: number) => setStarEvents((es) => es.filter((e) => e.seq !== seq));
  const clearMessages = () => setMessages([]);

  useEffect(() => {
    setWsUrlState(window.localStorage.getItem("thuraya.wsUrl") || DEFAULT_WS_URL);
    const envToken = (typeof process !== "undefined" && process.env.NEXT_PUBLIC_THURAYA_TOKEN) || "";
    const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
    setTokenState(window.localStorage.getItem("thuraya.token") || envToken || (isLocal ? "dev-pairing-token" : ""));
  }, []);

  const setWsUrl = (u: string) => {
    setWsUrlState(u);
    window.localStorage.setItem("thuraya.wsUrl", u);
  };
  const setToken = (t: string) => {
    setTokenState(t);
    window.localStorage.setItem("thuraya.token", t);
  };

  useEffect(() => {
    if (!wsUrl) return;
    const id = getOrCreateDeviceId();
    const cls = detectDeviceClass();
    setDeviceId(id);
    setDeviceClass(cls);

    let intentionalClose = false;
    setStatus("connecting");
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      backoffRef.current = 0; 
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
        const backendSkies = (payload.skies as { id: string; created_at: string }[]) ?? [];
        setSkies(backendSkies.map((s, i) => ({ id: s.id, label: `SKY-${String(i + 1).padStart(2, "0")}` })));
        setInitialStars((payload.stars as Record<string, unknown>[]) ?? []);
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
      if (channel === "turn") {
        if (eventKind === "star" && payload.starEvent) {
          setStarEvents((es) => [...es.slice(-99), { seq: starSeqRef.current++, event: payload.starEvent as StarEvent, ts: Date.now() }]);
          return;
        }
        if (eventKind === "update") {
          const ts = Date.now();
          if (payload.toolResult !== undefined) {
            setTurnEvents((es) => [...es, { kind: "tool", toolResult: payload.toolResult, visualization: payload.visualization, ts }]);
            const tr = payload.toolResult as { display?: { kind?: string }; summary?: string } | undefined;
            if (tr && (tr.display?.kind === "text" || tr.display?.kind === "none") && tr.summary) {
              pushNotice(tr.summary, "read");
            }
          }
          if (payload.costEstimate !== undefined) {
            setTurnEvents((es) => [...es, { kind: "cost", costEstimate: payload.costEstimate as TurnEvent["costEstimate"], ts }]);
          }
          return;
        }
        if (eventKind === "error") {
          setTurnError(((payload.message ?? payload.text) as string) ?? "error");
          setTurnActive(false);
          return;
        }
        if (eventKind === "done") {
          setMessages((m) => [...m, { role: "assistant", text: (payload.text as string) ?? "" }]);
          setTurnActive(false);
          return;
        }
      }
    };

    ws.onclose = (ev) => {
      if (ev.code === 4001) {
        setStatus("auth-failed"); 
        return;
      }
      setStatus("closed");
      if (intentionalClose) return;
      const attempt = backoffRef.current++;
      const delay = Math.min(15000, 500 * 2 ** attempt);
      reconnectTimerRef.current = setTimeout(() => setReconnectNonce((n) => n + 1), delay);
    };
    ws.onerror = () => setStatus("error");

    return () => {
      intentionalClose = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      ws.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wsUrl, token, reconnectNonce]);

  const sendRaw = (obj: unknown) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify(obj));
  };

  const sendChat = (text: string) => {
    setMessages((m) => [...m, { role: "user", text }]);
    setTurnEvents([]);
    setTurnError(null);
    setTurnActive(true);
    sendRaw({ type: "chat", text, modality: "text", skyId: skyIdRef.current });
  };

  const switchSky = (id: string) => {
    setTurnEvents([]);
    setTurnError(null);
    setTurnActive(false);
    sendRaw({ type: "switch-sky", skyId: id });
  };

  const createSky = () => {
    setTurnEvents([]);
    setTurnError(null);
    setTurnActive(false);
    sendRaw({ type: "create-sky" });
  };

  const deleteSky = (id: string) => {
    sendRaw({ type: "delete-sky", skyId: id });
  };

  const respondConfirm = (requestId: string, confirmed: boolean, confidence: number, passphrase?: string) => {
    sendRaw({ type: "confirm-response", requestId, confirmed, confidence, ...(passphrase ? { passphrase } : {}) });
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
      skies,
      initialStars,
      messages,
      pendingConfirm,
      sensorLog,
      turnEvents,
      starEvents,
      turnError,
      turnActive,
      notices,
      pushNotice,
      dismissNotice,
      dismissStarEvent,
      clearTurnError: () => setTurnError(null),
      clearMessages: () => setMessages([]),
      wsUrl,
      setWsUrl,
      token,
      setToken,
      sendChat,
      switchSky,
      createSky,
      deleteSky,
      respondConfirm,
      sendSensorSample,
      reportFidelity,
      sendRaw,
      onFrame,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [status, deviceId, deviceClass, skyId, profile, resumed, historyLength, peers, skies, initialStars, messages, pendingConfirm, sensorLog, turnEvents, starEvents, turnError, turnActive, notices, wsUrl, token],
  );

  return <WsContext.Provider value={value}>{children}</WsContext.Provider>;
}

export function useWs(): WsContextValue {
  const v = useContext(WsContext);
  if (!v) throw new Error("useWs() called outside <WsProvider>");
  return v;
}
