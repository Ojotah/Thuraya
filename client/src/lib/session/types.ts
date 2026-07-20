import type { StarEvent } from "@thuraya/shared";
import type { DeviceClass } from "../device.ts";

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
    params?: unknown;
    skyId?: string;
    script?: string;
  };
}

export interface TurnEvent {
  kind: "tool" | "cost";
  toolResult?: unknown;
  toolName?: string;
  visualization?: unknown;
  costEstimate?: { tokens: number; cost: number; model?: string; gated?: boolean };
  ts: number;
}

export interface StarEventEntry {
  seq: number;
  event: StarEvent;
  ts: number;
}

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

export interface ElicitRequest {
  requestId: string;
  question: string;
  options: string[];
  reason?: string;
  ts: number;
}

export interface SpeechPayload {
  format: string;
  audioBase64: string;
  engine: string;
  spokenText: string;
}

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

export interface SessionState {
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
  arrangeDir: "rtl" | "ltr" | null;
  turnLang: string | null;
  pendingElicit: ElicitRequest | null;
  lastSpeech: SpeechPayload | null;
  daemonConfig: DaemonClientConfig | null;
  lastTurnModality: "text" | "voice" | null;
  wsUrl: string;
  token: string;
}

export interface SessionControllerApi {
  respondElicit: (requestId: string, answer: string, modality?: "text" | "voice" | "tap") => void;
  clearSpeech: () => void;
  pushNotice: (text: string, tier?: string) => void;
  dismissNotice: (id: string) => void;
  dismissStarEvent: (seq: number) => void;
  clearTurnError: () => void;
  clearMessages: () => void;
  setWsUrl: (u: string) => void;
  setToken: (t: string) => void;
  stopChat: () => void;
  sendChat: (text: string, opts?: { modality?: "text" | "voice"; language?: string }) => void;
  callTool: (tool: string, args?: Record<string, unknown>, opts?: { timeoutMs?: number }) => Promise<UiToolResult>;
  setConfig: (patch: Record<string, unknown>) => void;
  fileUrl: (path: string) => string;
  proxyUrl: (url: string) => string;
  switchSky: (id: string) => void;
  createSky: () => void;
  deleteSky: (id: string) => void;
  closeStarOnServer: (starId: string) => void;
  respondConfirm: (requestId: string, confirmed: boolean, confidence: number, passphrase?: string) => void;
  sendSensorSample: (sensor: string, sample: unknown) => void;
  reportFidelity: (mode: string, tier: string) => void;
  sendRaw: (obj: unknown) => void;
  onFrame: (cb: (frame: Record<string, unknown>) => void) => () => void;
}

export interface WsContextValue extends SessionState, SessionControllerApi {}
