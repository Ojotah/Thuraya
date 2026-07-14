// The client's transport connection (§10 P4). Sends the "hello" handshake (device class +
// sensors, §10.1), tracks session/profile/peers, exposes chat + confirmation round-trip +
// sensor-stream + raw-frame passthrough (for the WebRTC signaling panel).
"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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
  /** The tool's registry name, when the daemon sent it — feeds the live activity line. */
  toolName?: string;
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

/** Phase 2: the model's clarifying question (the `elicit` channel) awaiting the user's answer. */
export interface ElicitRequest {
  requestId: string;
  question: string;
  options: string[];
  reason?: string;
  ts: number;
}

/** Phase 2: daemon-side synthesized speech for a voice turn (endpoint TTS mode). */
export interface SpeechPayload {
  format: string;
  audioBase64: string;
  engine: string;
  spokenText: string;
}

/** Phase 2: interaction/language config snapshot the daemon sends on hello.
 *  Phase 4/5 (additive): the snapshot now also carries fidelity/sensors/cost/widgets/models —
 *  everything the real settings, model-picker, budget, and widget surfaces render from. */
export interface DaemonClientConfig {
  interaction?: {
    wakeWord?: string;
    defaultMode?: "push-to-talk" | "ambient";
    tts?: boolean;
    stt?: string;
    ttsEngine?: string;
    outputStyle?: "balanced" | "concise" | "explanatory" | "formal";
    reducedAudio?: boolean;
  };
  language?: { primary?: string; enabled?: string[]; numerals?: string; detect?: boolean };
  fidelity?: { mode?: string; overrides?: Record<string, unknown> };
  sensors?: { camera?: string; mic?: string; cloudVision?: boolean };
  cost?: { budgetPerSky?: number | null; budgetPerDay?: number | null; gateAboveTokens?: number; autoCheapen?: boolean };
  widgets?: {
    weather?: { latitude?: number; longitude?: number; label?: string };
    markets?: { symbols?: string[] };
    news?: { feeds?: string[] };
    email?: { maildir?: string };
    map?: { latitude?: number; longitude?: number; zoom?: number; label?: string };
    clock?: { zones?: string[] };
  };
  models?: {
    registry?: Array<{ id: string; free?: boolean; costPerToken?: number; latencyClass?: string; contextSize?: number; vision?: boolean; toolReliability?: string }>;
    routing?: { mode?: string; pinned?: string; neverAutoEscalate?: boolean };
  };
  capabilities?: Record<string, { vision?: boolean; streaming?: boolean; toolReliability?: string; costPerToken?: number; latencyClass?: string; contextSize?: number }>;
  defaultModel?: string;
}

/** Phase 4: one ui-tool response (the direct, still-choke-pointed tool channel). */
export interface UiToolResult {
  ok: boolean;
  content?: Record<string, unknown>;
  error?: string;
  tier?: string;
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
  skies: { id: string; label: string; labelAr?: string }[];
  initialStars: Record<string, unknown>[];
  messages: ChatEntry[];
  pendingConfirm: ConfirmRequest | null;
  sensorLog: SensorLogEntry[];
  turnEvents: TurnEvent[];
  starEvents: StarEventEntry[];
  turnError: string | null;
  turnActive: boolean;
  notices: Notice[];
  /** Phase 2: arrangement direction for THIS sky — driven by the request language (§1.4). */
  arrangeDir: "rtl" | "ltr" | null;
  turnLang: string | null;
  /** Phase 2: the model's clarifying question awaiting an answer (null when none). */
  pendingElicit: ElicitRequest | null;
  respondElicit: (requestId: string, answer: string, modality?: "text" | "voice" | "tap") => void;
  /** Phase 2: last daemon-synthesized speech (endpoint TTS) — consumers play then clear. */
  lastSpeech: SpeechPayload | null;
  clearSpeech: () => void;
  /** Phase 2: interaction/language config snapshot from the daemon's hello response. */
  daemonConfig: DaemonClientConfig | null;
  /** Phase 2: how the most recent turn was submitted (drives spoken replies to voice turns). */
  lastTurnModality: "text" | "voice" | null;
  pushNotice: (text: string, tier?: string) => void;
  dismissNotice: (id: string) => void;
  dismissStarEvent: (seq: number) => void;
  clearTurnError: () => void;
  clearMessages: () => void;
  wsUrl: string;
  setWsUrl: (u: string) => void;
  token: string;
  setToken: (t: string) => void;
  stopChat: () => void;
  sendChat: (text: string, opts?: { modality?: "text" | "voice"; language?: string }) => void;
  /** Phase 4: invoke ONE registered daemon tool directly (file browser, widgets, control
   *  panels, model picker). Still the single choke point server-side — tiers/confirm/audit
   *  apply; a gated call resolves after the user answers the confirm card. */
  callTool: (tool: string, args?: Record<string, unknown>, opts?: { timeoutMs?: number }) => Promise<UiToolResult>;
  /** Phase 5: write config keys (settings star). Schema-validated + persisted daemon-side;
   *  the fresh snapshot comes back on the `config` channel and updates daemonConfig. */
  setConfig: (patch: Record<string, unknown>) => void;
  /** Phase 4: HTTP URL that streams a local file's real bytes (viewers). Same host as the WS. */
  fileUrl: (path: string) => string;
  switchSky: (id: string) => void;
  createSky: () => void;
  deleteSky: (id: string) => void;
  /** Permanently remove a model-lit star on the daemon so it does NOT return on reload. */
  closeStarOnServer: (starId: string) => void;
  respondConfirm: (requestId: string, confirmed: boolean, confidence: number, passphrase?: string) => void;
  sendSensorSample: (sensor: string, sample: unknown) => void;
  reportFidelity: (mode: string, tier: string) => void;
  sendRaw: (obj: unknown) => void;
  onFrame: (cb: (frame: Record<string, unknown>) => void) => () => void;
}

const WsContext = createContext<WsContextValue | null>(null);

const DEFAULT_WS_URL =
  (typeof process !== "undefined" && process.env.NEXT_PUBLIC_THURAYA_WS_URL) || "ws://127.0.0.1:8888";

const CONSTELLATIONS = [
  { en: "Andromeda", ar: "المرأة المسلسلة" },
  { en: "Antlia", ar: "مفرغة الهواء" },
  { en: "Apus", ar: "طائر الفردوس" },
  { en: "Aquarius", ar: "الدلو" },
  { en: "Aquila", ar: "العقاب" },
  { en: "Ara", ar: "المجمرة" },
  { en: "Aries", ar: "الحمل" },
  { en: "Auriga", ar: "ممسك الأعنة" },
  { en: "Boötes", ar: "العواء" },
  { en: "Caelum", ar: "آلة النقاش" },
  { en: "Camelopardalis", ar: "الزرافة" },
  { en: "Cancer", ar: "السرطان" },
  { en: "Canes Venatici", ar: "السلوقيان" },
  { en: "Canis Major", ar: "الكلب الأكبر" },
  { en: "Canis Minor", ar: "الكلب الأصغر" },
  { en: "Capricornus", ar: "الجدي" },
  { en: "Carina", ar: "القاعدة" },
  { en: "Cassiopeia", ar: "ذات الكرسي" },
  { en: "Centaurus", ar: "قنطورس" },
  { en: "Cepheus", ar: "الملتهب" },
  { en: "Cetus", ar: "قيطس" },
  { en: "Chamaeleon", ar: "الحرباء" },
  { en: "Circinus", ar: "البيكار" },
  { en: "Columba", ar: "الحمامة" },
  { en: "Coma Berenices", ar: "الهلبة" },
  { en: "Corona Australis", ar: "الإكليل الجنوبي" },
  { en: "Corona Borealis", ar: "الإكليل الشمالي" },
  { en: "Corvus", ar: "الغراب" },
  { en: "Crater", ar: "الباطية" },
  { en: "Crux", ar: "صليب الجنوب" },
  { en: "Cygnus", ar: "الدجاجة" },
  { en: "Delphinus", ar: "الدلفين" },
  { en: "Dorado", ar: "أبو سيف" }
];

export function WsProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<ConnStatus>("connecting");
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [deviceClass, setDeviceClass] = useState<DeviceClass | null>(null);
  const [skyId, setSkyId] = useState<string | null>(null);
  const [profile, setProfile] = useState<ShellProfile | null>(null);
  const [resumed, setResumed] = useState(false);
  const [historyLength, setHistoryLength] = useState(0);
  const [peers, setPeers] = useState<PeerInfo[]>([]);
  const [skies, setSkies] = useState<{ id: string; label: string; labelAr?: string }[]>([]);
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
  const [arrangeDir, setArrangeDir] = useState<"rtl" | "ltr" | null>(null);
  const [turnLang, setTurnLang] = useState<string | null>(null);
  const [pendingElicit, setPendingElicit] = useState<ElicitRequest | null>(null);
  const [lastSpeech, setLastSpeech] = useState<SpeechPayload | null>(null);
  const [daemonConfig, setDaemonConfig] = useState<DaemonClientConfig | null>(null);
  const [lastTurnModality, setLastTurnModality] = useState<"text" | "voice" | null>(null);
  const [wsUrl, setWsUrlState] = useState(DEFAULT_WS_URL);
  const [token, setTokenState] = useState("");

  const wsRef = useRef<WebSocket | null>(null);
  const listenersRef = useRef(new Set<(frame: Record<string, unknown>) => void>());
  const skyIdRef = useRef<string | null>(null);
  // Phase 4: in-flight ui-tool requests awaiting their `ui` frame, keyed by requestId.
  const uiPendingRef = useRef(new Map<string, { resolve: (r: UiToolResult) => void; timer: ReturnType<typeof setTimeout> }>());
  const uiSeqRef = useRef(0);
  // Phase 4: per-star last-seen revision — an event may arrive on BOTH the turn stream and the
  // background `stars` channel; revisions are monotonic per star, so apply each exactly once.
  const starRevRef = useRef(new Map<string, number>());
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
        setSkies(backendSkies.map((s) => {
          let hash = 0;
          for (let i = 0; i < s.id.length; i++) hash = Math.imul(31, hash) + s.id.charCodeAt(i) | 0;
          const c = CONSTELLATIONS[Math.abs(hash) % 33];
          return { id: s.id, label: c.en.toUpperCase(), labelAr: c.ar };
        }));
        setInitialStars((payload.stars as Record<string, unknown>[]) ?? []);
        const history = (payload.history as { role: string; content: string }[]) ?? [];
        setMessages(
          history
            .filter((m) => m.role === "user" || m.role === "assistant")
            .map((m) => ({ role: m.role as "user" | "assistant", text: m.content })),
        );
        // Phase 2: restore the sky's arrangement direction + take the config snapshot.
        if (payload.skyDirection === "rtl" || payload.skyDirection === "ltr") setArrangeDir(payload.skyDirection);
        if (typeof payload.skyLanguage === "string") setTurnLang(payload.skyLanguage);
        if (payload.config && typeof payload.config === "object") setDaemonConfig(payload.config as DaemonClientConfig);
        setPendingElicit(null);
        return;
      }
      // Phase 2: the model's clarifying question — one short, tap-or-say-answerable card.
      if (channel === "elicit" && eventKind === "update") {
        setPendingElicit({
          requestId: payload.requestId as string,
          question: (payload.question as string) ?? "",
          options: (payload.options as string[]) ?? [],
          reason: payload.reason as string | undefined,
          ts: Date.now(),
        });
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
      // Phase 4: ui-tool responses — resolve the matching in-flight promise.
      if (channel === "ui" && eventKind === "update") {
        const reqId = payload.requestId as string | undefined;
        if (reqId) {
          const pending = uiPendingRef.current.get(reqId);
          if (pending) {
            clearTimeout(pending.timer);
            uiPendingRef.current.delete(reqId);
            pending.resolve({
              ok: payload.ok !== false,
              content: payload.content as Record<string, unknown> | undefined,
              error: payload.error as string | undefined,
              tier: payload.tier as string | undefined,
            });
          }
        }
        return;
      }
      // Phase 5: fresh config snapshot after a set-config write (any device on this sky).
      if (channel === "config") {
        if (eventKind === "update" && payload.config && typeof payload.config === "object") {
          setDaemonConfig(payload.config as DaemonClientConfig);
        } else if (eventKind === "error") {
          pushNotice((payload.message as string) ?? "settings rejected", "error");
        }
        return;
      }
      const applyStarEvent = (ev: StarEvent) => {
        const seen = starRevRef.current.get(ev.starId) ?? -1;
        if (ev.revision <= seen) return; // already applied via the other channel
        starRevRef.current.set(ev.starId, ev.revision);
        setStarEvents((es) => [...es.slice(-99), { seq: starSeqRef.current++, event: ev, ts: Date.now() }]);
      };
      // Phase 4: star events born OUTSIDE a turn (background research, scheduled agents).
      if (channel === "stars" && eventKind === "star" && payload.starEvent) {
        applyStarEvent(payload.starEvent as StarEvent);
        return;
      }
      if (channel === "turn") {
        if (eventKind === "star" && payload.starEvent) {
          applyStarEvent(payload.starEvent as StarEvent);
          return;
        }
        if (eventKind === "update") {
          const ts = Date.now();
          // Phase 2: request language → arrangement direction for this turn (§1.4).
          if (payload.turnLanguage && typeof payload.turnLanguage === "object") {
            const tl = payload.turnLanguage as { lang?: string; dir?: string };
            if (tl.dir === "rtl" || tl.dir === "ltr") setArrangeDir(tl.dir);
            if (typeof tl.lang === "string") setTurnLang(tl.lang);
          }
          // Phase 2: daemon-synthesized speech (endpoint TTS) for a voice turn.
          if (payload.speech && typeof payload.speech === "object") {
            setLastSpeech(payload.speech as unknown as SpeechPayload);
          }
          // Phase 2: a daemon-side (endpoint STT) transcript — show it as the user's message.
          if (payload.transcript && typeof payload.transcript === "object") {
            const tr = payload.transcript as { text?: string };
            if (tr.text) setMessages((m) => [...m, { role: "user", text: tr.text! }]);
          }
          if (payload.toolResult !== undefined) {
            setTurnEvents((es) => [...es, { kind: "tool", toolResult: payload.toolResult, toolName: typeof payload.toolName === "string" ? payload.toolName : undefined, visualization: payload.visualization, ts }]);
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
          const msg = ((payload.message ?? payload.text) as string) ?? "error";
          setTurnError(msg);
          setTurnActive(false);
          // Critical messages stay reviewable in the notification center after dismissal.
          pushNotice(msg, "error");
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

  // Stable identity (only reads refs): consumers can safely list it in effect/callback deps
  // without re-running on every WS frame. This is what stops the files star from reloading its
  // directory (and the ambient widgets from re-subscribing their polls) on unrelated frames.
  const sendRaw = useCallback((obj: unknown) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify(obj));
  }, []);

  const sendChat = (text: string, opts?: { modality?: "text" | "voice"; language?: string }) => {
    setMessages((m) => [...m, { role: "user", text }]);
    setTurnEvents([]);
    setTurnError(null);
    setTurnActive(true);
    setLastTurnModality(opts?.modality ?? "text");
    sendRaw({
      type: "chat",
      text,
      modality: opts?.modality ?? "text",
      ...(opts?.language ? { language: opts.language } : {}),
      skyId: skyIdRef.current,
    });
  };

  const stopChat = () => {
    setTurnActive(false);
    sendRaw({ type: "cancel-turn" });
  };

  const respondElicit = (requestId: string, answer: string, modality: "text" | "voice" | "tap" = "tap") => {
    sendRaw({ type: "elicit-response", requestId, answer, answerModality: modality });
    setPendingElicit(null);
  };

  // Phase 4: the direct tool channel for UI surfaces. Long default timeout — a gated call
  // legitimately waits for the user's confirm-card answer.
  const callTool = useCallback((tool: string, args: Record<string, unknown> = {}, opts?: { timeoutMs?: number }): Promise<UiToolResult> => {
    const requestId = `uit-${Date.now().toString(36)}-${uiSeqRef.current++}`;
    return new Promise<UiToolResult>((resolve) => {
      if (wsRef.current?.readyState !== WebSocket.OPEN) {
        resolve({ ok: false, error: "not connected" });
        return;
      }
      const timer = setTimeout(() => {
        uiPendingRef.current.delete(requestId);
        resolve({ ok: false, error: "timeout" });
      }, opts?.timeoutMs ?? 120_000);
      uiPendingRef.current.set(requestId, { resolve, timer });
      sendRaw({ type: "ui-tool", requestId, tool, args, skyId: skyIdRef.current });
    });
  }, [sendRaw]);

  // Phase 5: settings writes (config keys only; validated + persisted daemon-side).
  const setConfig = (patch: Record<string, unknown>) => sendRaw({ type: "set-config", patch });

  // Phase 4: the /file endpoint shares the WS host/port + pairing token.
  const fileUrl = (path: string): string => {
    const base = wsUrl.replace(/^ws(s?):\/\//, "http$1://").replace(/\/+$/, "");
    return `${base}/file?path=${encodeURIComponent(path)}&token=${encodeURIComponent(token)}`;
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

  const closeStarOnServer = (starId: string) => sendRaw({ type: "star-close", starId });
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
      arrangeDir,
      turnLang,
      pendingElicit,
      respondElicit,
      lastSpeech,
      clearSpeech: () => setLastSpeech(null),
      daemonConfig,
      lastTurnModality,
      pushNotice,
      dismissNotice,
      dismissStarEvent,
      clearTurnError: () => setTurnError(null),
      clearMessages: () => setMessages([]),
      wsUrl,
      setWsUrl,
      token,
      setToken,
      stopChat,
      sendChat,
      callTool,
      setConfig,
      fileUrl,
      switchSky,
      createSky,
      deleteSky,
      closeStarOnServer,
      respondConfirm,
      sendSensorSample,
      reportFidelity,
      sendRaw,
      onFrame,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [status, deviceId, deviceClass, skyId, profile, resumed, historyLength, peers, skies, initialStars, messages, pendingConfirm, sensorLog, turnEvents, starEvents, turnError, turnActive, notices, arrangeDir, turnLang, pendingElicit, lastSpeech, daemonConfig, lastTurnModality, wsUrl, token],
  );

  return <WsContext.Provider value={value}>{children}</WsContext.Provider>;
}

export function useWs(): WsContextValue {
  const v = useContext(WsContext);
  if (!v) throw new Error("useWs() called outside <WsProvider>");
  return v;
}
