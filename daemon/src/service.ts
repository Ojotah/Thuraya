import { randomUUID } from "node:crypto";
import { assertStreamEvent, type StreamEvent } from "@thuraya/shared";
import { runTurn, type OrchestratorDeps, type TurnInput } from "./orchestrator.ts";
import type { ConnectionHub } from "./transport/connections.ts";
import type { SkyEngine } from "./session/engine.ts";
import type { DeviceStore, DeviceClass, FidelityMode } from "./session/devices.ts";
import type { ConfirmationDecision } from "./permission/confirm.ts";
import { terminalSessions } from "./tools/terminal.ts";
import type { StarEngine } from "./stars/engine.ts";
import type { SttEngine, TtsEngine } from "./voice/engines.ts";
import type { IDaemonTransport, ITransportHandler } from "./transport/types.ts";

export interface DaemonServiceOptions {
  hub: ConnectionHub;
  skyEngine: SkyEngine;
  starEngine?: StarEngine;
  deviceStore: DeviceStore;
  stt?: SttEngine;
  tts?: TtsEngine;
  clientConfig?: { interaction: Record<string, unknown>; language: Record<string, unknown> };
  requireAuth?: boolean;
  authToken?: string;
  applySettings?: (patch: Record<string, unknown>) => Record<string, unknown>;
  log?: (m: string) => void;
}

export type ShellProfile = "desktop-shell" | "other-desktop-shell" | "mobile-companion";

export function profileFor(deviceClass: DeviceClass): ShellProfile {
  if (deviceClass === "mobile") return "mobile-companion";
  if (deviceClass === "linux-desktop") return "desktop-shell";
  return "other-desktop-shell";
}

export interface ClientFrame {
  type?: string;
  text?: string;
  modality?: TurnInput["modality"];
  images?: TurnInput["images"];
  skyId?: string;
  language?: string;
  audioBase64?: string;
  mime?: string;
  answer?: string;
  answerModality?: "text" | "voice" | "tap";
  deviceId?: string;
  deviceClass?: DeviceClass;
  sensors?: string[];
  token?: string;
  requestId?: string;
  confirmed?: boolean;
  confidence?: number;
  passphrase?: string;
  to?: string;
  payload?: unknown;
  sensor?: string;
  sample?: unknown;
  fidelityMode?: FidelityMode;
  fidelityTier?: FidelityMode;
  command?: string;
  cwd?: string;
  cols?: number;
  rows?: number;
  sessionId?: string;
  data?: string;
  tool?: string;
  args?: Record<string, unknown>;
  patch?: Record<string, unknown>;
  starId?: string;
}

interface ConnectionState {
  deviceId: string | null;
  skyId: string | null;
  authenticated: boolean;
  ownedSessions: Set<string>;
  seqCounters: Map<string, number>;
}

export class DaemonService implements ITransportHandler {
  private connections = new Map<string, ConnectionState>();
  private terminalRoutes = new Map<string, string>();
  private terminalArmed = false;
  private unsubscribeStars: () => void = () => {};
  private bgStarSeq = 0;

  constructor(
    private transport: IDaemonTransport,
    private deps: OrchestratorDeps,
    private opts?: DaemonServiceOptions
  ) {
    this.transport.setHandler(this);
  }

  public start() {
    this.armTerminalRouting();
    
    if (this.opts?.starEngine && this.opts.hub) {
      this.unsubscribeStars = this.opts.starEngine.subscribe((ev) => {
        this.opts!.hub.broadcastToSky(
          ev.skyId,
          assertStreamEvent<StreamEvent>({ channel: "stars", seq: this.bgStarSeq++, event: "star", payload: { starEvent: ev } })
        );
      });
    }
  }

  public stop() {
    this.unsubscribeStars();
  }

  private armTerminalRouting() {
    if (this.terminalArmed) return;
    this.terminalArmed = true;
    terminalSessions.onData((ev) => {
      const connectionId = this.terminalRoutes.get(ev.sessionId);
      if (connectionId) {
        this.transport.send(connectionId, { type: "terminal-data", ...ev });
      }
    });
  }

  private sendEvent(connectionId: string, state: ConnectionState, channel: string, event: StreamEvent["event"], payload: Record<string, unknown>) {
    const seq = state.seqCounters.get(channel) ?? 0;
    state.seqCounters.set(channel, seq + 1);
    this.transport.send(connectionId, assertStreamEvent<StreamEvent>({ channel, seq, event, payload }));
  }

  public onConnect(connectionId: string) {
    this.connections.set(connectionId, {
      deviceId: null,
      skyId: null,
      authenticated: !this.opts, // legacy mode needs no handshake
      ownedSessions: new Set(),
      seqCounters: new Map()
    });
  }

  public onDisconnect(connectionId: string) {
    const state = this.connections.get(connectionId);
    if (!state) return;
    
    for (const sid of state.ownedSessions) {
      this.terminalRoutes.delete(sid);
    }
    state.ownedSessions.clear();
    
    if (this.opts && state.deviceId) {
      this.opts.hub.unregister(state.deviceId);
      this.opts.log?.(`[transport] device ${state.deviceId} disconnected`);
    }
    this.connections.delete(connectionId);
  }

  public async onMessage(connectionId: string, message: unknown) {
    const state = this.connections.get(connectionId);
    if (!state) return;

    let msg: ClientFrame;
    try {
      if (typeof message === "string") {
        msg = JSON.parse(message);
      } else {
        msg = message as ClientFrame; // assuming object directly passed from transport
      }
    } catch {
      this.sendEvent(connectionId, state, "turn", "error", { message: "bad JSON" });
      return;
    }

    const p4 = this.opts;

    // ── P4: handshake ──
    if (p4 && msg.type === "hello") {
      if (p4.requireAuth && msg.token !== p4.authToken) {
        this.sendEvent(connectionId, state, "session", "error", { message: "auth failed: missing or incorrect pairing token" });
        p4.log?.(`[transport] REJECTED hello from ${msg.deviceId ?? "(unknown)"}: bad token`);
        // transport should close if we want, but returning is fine or we can add transport.close
        return;
      }
      state.authenticated = true;
      state.deviceId = msg.deviceId ?? `device-${randomUUID()}`;
      const deviceClass: DeviceClass = msg.deviceClass ?? "other-desktop";
      const sensors = msg.sensors ?? [];

      const { sky, resumed } = p4.skyEngine.resumeOrCreateSky({ id: msg.skyId ?? null, deviceId: state.deviceId });
      state.skyId = sky.id;

      p4.hub.register({ deviceId: state.deviceId, deviceClass, sensors, skyId: state.skyId, connectionId, connectedAt: new Date().toISOString() });
      p4.deviceStore.upsert({ id: state.deviceId, deviceClass, sensors, lastSkyId: state.skyId });

      const history = p4.skyEngine.getContext(state.skyId);
      const peers = p4.hub
        .forSky(state.skyId)
        .filter((d) => d.deviceId !== state.deviceId)
        .map((d) => ({ deviceId: d.deviceId, deviceClass: d.deviceClass }));

      const skies = p4.skyEngine.listSkies();
      const stars = p4.starEngine?.list(state.skyId) ?? [];
      
      this.sendEvent(connectionId, state, "session", "update", {
        deviceId: state.deviceId, skyId: state.skyId, resumed, historyLength: history.length, history, peers, skies, stars,
        skyLanguage: sky.language ?? null,
        skyDirection: sky.direction ?? null,
        ...(p4.clientConfig ? { config: p4.clientConfig } : {}),
      });
      this.sendEvent(connectionId, state, "profile", "update", { deviceId: state.deviceId, deviceClass, sensors, profile: profileFor(deviceClass) });
      p4.log?.(`[transport] hello: device=${state.deviceId} class=${deviceClass} sky=${state.skyId} resumed=${resumed} sensors=[${sensors.join(",")}] peers=${peers.length}`);
      return;
    }

    if (p4 && !state.authenticated) {
      this.sendEvent(connectionId, state, "session", "error", { message: "not authenticated: send hello first" });
      return;
    }

    // ── P4: confirm-response ──
    if (p4 && msg.type === "confirm-response" && msg.requestId) {
      const decision: ConfirmationDecision = {
        confirmed: !!msg.confirmed,
        confidence: typeof msg.confidence === "number" ? msg.confidence : 0,
        modality: "text",
        passphrase: msg.passphrase,
      };
      const matched = p4.hub.resolveConfirm(msg.requestId, decision);
      p4.log?.(`[transport] confirm-response ${msg.requestId} from ${state.deviceId}: confirmed=${decision.confirmed} confidence=${decision.confidence} matched=${matched}`);
      return;
    }

    // ── P4: elicit-response ──
    if (p4 && msg.type === "elicit-response" && msg.requestId) {
      const matched = p4.hub.resolveElicit(msg.requestId, {
        answer: String(msg.answer ?? ""),
        modality: msg.answerModality ?? "text",
      });
      p4.log?.(`[transport] elicit-response ${msg.requestId} from ${state.deviceId}: "${String(msg.answer ?? "").slice(0, 60)}" matched=${matched}`);
      return;
    }

    // ── P4: webrtc-signal ──
    if (p4 && msg.type === "webrtc-signal") {
      const n = p4.hub.relaySignal(state.deviceId!, msg.to, state.skyId!, msg.payload);
      p4.log?.(`[transport] relayed webrtc-signal (${state.deviceId} -> ${msg.to ?? `sky ${state.skyId}`}), delivered=${n}`);
      return;
    }

    // ── P4: sensor ──
    if (p4 && msg.type === "sensor") {
      p4.hub.broadcastToSky(
        state.skyId,
        assertStreamEvent<StreamEvent>({
          channel: "sensor",
          seq: state.seqCounters.get("sensor-out") ?? 0,
          event: "delta",
          payload: { fromDevice: state.deviceId, sensor: msg.sensor, sample: msg.sample as Record<string, unknown> },
        }),
        state.deviceId ?? undefined,
      );
      state.seqCounters.set("sensor-out", (state.seqCounters.get("sensor-out") ?? 0) + 1);
      return;
    }

    // ── P4: fidelity ──
    if (p4 && msg.type === "fidelity") {
      if (state.deviceId) {
        const existing = p4.hub.get(state.deviceId);
        p4.deviceStore.upsert({
          id: state.deviceId,
          deviceClass: existing?.deviceClass ?? "other-desktop",
          sensors: existing?.sensors ?? [],
          fidelityMode: msg.fidelityMode,
          fidelityTier: msg.fidelityTier,
          lastSkyId: state.skyId ?? undefined,
        });
      }
      p4.log?.(`[transport] fidelity report from ${state.deviceId}: mode=${msg.fidelityMode} tier=${msg.fidelityTier}`);
      return;
    }

    // ── P4: ui-tool ──
    if (msg.type === "ui-tool" && typeof msg.tool === "string" && msg.requestId) {
      if (p4 && !state.authenticated) return;
      const respond = (payload: Record<string, unknown>) =>
        this.sendEvent(connectionId, state, "ui", "update", { requestId: msg.requestId, tool: msg.tool, ...payload });
      const tool = this.deps.registry.get(msg.tool);
      if (!tool) {
        respond({ ok: false, error: `No tool "${msg.tool}"` });
        return;
      }
      const call = { id: `ui-${randomUUID().slice(0, 8)}`, name: msg.tool, args: msg.args ?? {} };
      try {
        if (this.deps.engine) {
          const guard = await this.deps.engine.guardExecute(tool, call, { modality: "text", skyId: state.skyId ?? msg.skyId ?? null, untrusted: false });
          respond({ ok: !guard.error, content: guard.content, ...(guard.error ? { error: guard.error.message } : {}), tier: guard.effectiveTier });
          p4?.log?.(`[transport] ui-tool ${msg.tool} by ${state.deviceId ?? "(legacy)"} -> ${guard.outcome} tier=${guard.effectiveTier}`);
        } else {
          const content = await tool.execute(call.args, { skyId: state.skyId ?? msg.skyId ?? null, modality: "text" });
          respond({ ok: true, content, tier: tool.tier });
        }
      } catch (err) {
        respond({ ok: false, error: err instanceof Error ? err.message : String(err) });
      }
      return;
    }

    // ── P5: set-config ──
    if (p4 && msg.type === "set-config" && msg.patch && typeof msg.patch === "object") {
      if (!p4.applySettings) {
        this.sendEvent(connectionId, state, "config", "error", { message: "Settings channel is not wired on this transport." });
        return;
      }
      try {
        const snapshot = p4.applySettings(msg.patch);
        const frame = assertStreamEvent<StreamEvent>({
          channel: "config",
          seq: state.seqCounters.get("config") ?? 0,
          event: "update",
          payload: { config: snapshot },
        });
        state.seqCounters.set("config", (state.seqCounters.get("config") ?? 0) + 1);
        if (state.skyId) p4.hub.broadcastToSky(state.skyId, frame);
        else this.transport.send(connectionId, frame);
        p4.log?.(`[transport] set-config by ${state.deviceId}: ${Object.keys(msg.patch).join(", ")}`);
      } catch (err) {
        this.sendEvent(connectionId, state, "config", "error", { message: `Settings rejected: ${err instanceof Error ? err.message : String(err)}` });
      }
      return;
    }

    // ── P14: terminal ──
    if (msg.type === "terminal-open") {
      if (!state.authenticated) return;
      const id = terminalSessions.open(String(msg.command ?? ""), { cwd: msg.cwd, cols: msg.cols, rows: msg.rows });
      state.ownedSessions.add(id);
      this.terminalRoutes.set(id, connectionId);
      this.transport.send(connectionId, { type: "terminal-opened", sessionId: id, scrollback: terminalSessions.getScrollback(id) ?? "" });
      p4?.log?.(`[transport] terminal-open ${id} by ${state.deviceId ?? "(legacy)"}`);
      return;
    }
    if (msg.type === "terminal-input" && msg.sessionId) {
      if (state.ownedSessions.has(msg.sessionId)) terminalSessions.write(msg.sessionId, String(msg.data ?? ""));
      return;
    }
    if (msg.type === "terminal-resize" && msg.sessionId && msg.cols && msg.rows) {
      if (state.ownedSessions.has(msg.sessionId)) terminalSessions.resize(msg.sessionId, msg.cols, msg.rows);
      return;
    }
    if (msg.type === "terminal-close" && msg.sessionId) {
      if (state.ownedSessions.has(msg.sessionId)) {
        terminalSessions.close(msg.sessionId);
        this.terminalRoutes.delete(msg.sessionId);
        state.ownedSessions.delete(msg.sessionId);
      }
      return;
    }

    // ── P4: sky switching ──
    if (p4 && state.deviceId) {
      if (msg.type === "switch-sky" && msg.skyId) {
        if (msg.skyId === state.skyId) return;
        const found = p4.skyEngine.resumeSky(msg.skyId);
        if (found) {
          state.skyId = found.id;
          const existing = p4.hub.get(state.deviceId);
          p4.hub.register({ deviceId: state.deviceId, deviceClass: existing?.deviceClass ?? "other-desktop", sensors: existing?.sensors ?? [], skyId: state.skyId, connectionId, connectedAt: new Date().toISOString() });
          p4.deviceStore.upsert({ id: state.deviceId, deviceClass: existing?.deviceClass ?? "other-desktop", sensors: existing?.sensors ?? [], lastSkyId: state.skyId });
          
          const history = p4.skyEngine.getContext(state.skyId);
          const skies = p4.skyEngine.listSkies();
          const stars = p4.starEngine?.list(state.skyId) ?? [];
          this.sendEvent(connectionId, state, "session", "update", { deviceId: state.deviceId, skyId: state.skyId, resumed: true, historyLength: history.length, history, peers: [], skies, stars });
        } else {
          const history = p4.skyEngine.getContext(state.skyId!);
          const skies = p4.skyEngine.listSkies();
          const stars = p4.starEngine?.list(state.skyId!) ?? [];
          this.sendEvent(connectionId, state, "session", "update", { deviceId: state.deviceId, skyId: state.skyId!, resumed: true, historyLength: history.length, history, peers: [], skies, stars });
        }
        return;
      }

      if (msg.type === "star-close" && msg.starId && p4.starEngine) {
        try {
          const removed = p4.starEngine.delete(state.skyId!, msg.starId);
          p4.log?.(`[transport] star-close ${msg.starId} in ${state.skyId} removed=${removed}`);
        } catch (err) {
          p4.log?.(`[transport] star-close failed: ${err instanceof Error ? err.message : String(err)}`);
        }
        return;
      }

      if (msg.type === "create-sky") {
        const sky = p4.skyEngine.createSky({ deviceId: state.deviceId });
        state.skyId = sky.id;
        const existing = p4.hub.get(state.deviceId);
        p4.hub.register({ deviceId: state.deviceId, deviceClass: existing?.deviceClass ?? "other-desktop", sensors: existing?.sensors ?? [], skyId: state.skyId, connectionId, connectedAt: new Date().toISOString() });
        p4.deviceStore.upsert({ id: state.deviceId, deviceClass: existing?.deviceClass ?? "other-desktop", sensors: existing?.sensors ?? [], lastSkyId: state.skyId });

        const history = p4.skyEngine.getContext(state.skyId);
        const skies = p4.skyEngine.listSkies();
        const stars = p4.starEngine?.list(state.skyId) ?? [];
        this.sendEvent(connectionId, state, "session", "update", { deviceId: state.deviceId, skyId: state.skyId, resumed: false, historyLength: history.length, history, peers: [], skies, stars });
        return;
      }

      if (msg.type === "delete-sky" && msg.skyId) {
        p4.skyEngine.deleteSky(msg.skyId);
        if (state.skyId === msg.skyId) {
          const { sky, resumed } = p4.skyEngine.resumeOrCreateSky({ deviceId: state.deviceId });
          state.skyId = sky.id;
          const existing = p4.hub.get(state.deviceId);
          p4.hub.register({ deviceId: state.deviceId, deviceClass: existing?.deviceClass ?? "other-desktop", sensors: existing?.sensors ?? [], skyId: state.skyId, connectionId, connectedAt: new Date().toISOString() });
          p4.deviceStore.upsert({ id: state.deviceId, deviceClass: existing?.deviceClass ?? "other-desktop", sensors: existing?.sensors ?? [], lastSkyId: state.skyId });
          const history = p4.skyEngine.getContext(state.skyId);
          const skies = p4.skyEngine.listSkies();
          const stars = p4.starEngine?.list(state.skyId) ?? [];
          this.sendEvent(connectionId, state, "session", "update", { deviceId: state.deviceId, skyId: state.skyId, resumed, historyLength: history.length, history, peers: [], skies, stars });
        } else {
          const history = p4.skyEngine.getContext(state.skyId!);
          const skies = p4.skyEngine.listSkies();
          const stars = p4.starEngine?.list(state.skyId!) ?? [];
          this.sendEvent(connectionId, state, "session", "update", { deviceId: state.deviceId, skyId: state.skyId!, resumed: true, historyLength: history.length, history, peers: [], skies, stars });
        }
        return;
      }
    }

    // ── Phase 2: voice-turn ──
    let turnText: string | null = null;
    let turnModality: TurnInput["modality"] = msg.modality ?? "text";
    if (msg.type === "voice-turn" && typeof msg.audioBase64 === "string") {
      if (!p4?.stt || p4.stt.mode !== "endpoint") {
        this.sendEvent(connectionId, state, "turn", "error", { message: `voice-turn needs interaction.stt = "endpoint:<providerId>" (current mode: ${p4?.stt?.mode ?? "none"}). In "browser" mode transcribe client-side and send a chat frame with modality:"voice".` });
        return;
      }
      try {
        const t = await p4.stt.transcribe(Buffer.from(msg.audioBase64, "base64"), { mime: msg.mime, langHint: msg.language });
        if (!t || !t.text) {
          this.sendEvent(connectionId, state, "turn", "error", { message: "STT produced no text for this utterance." });
          return;
        }
        this.sendEvent(connectionId, state, "turn", "update", { transcript: { text: t.text, engine: t.engine, ...(t.lang ? { lang: t.lang } : {}) } });
        p4.log?.(`[voice] transcript (${t.engine}): "${t.text.slice(0, 80)}"`);
        turnText = t.text;
        turnModality = "voice";
      } catch (err) {
        this.sendEvent(connectionId, state, "turn", "error", { message: `STT failed: ${err instanceof Error ? err.message : String(err)}` });
        return;
      }
    }

    // ── chat ──
    if (turnText === null) {
      if (msg.type !== "chat" || typeof msg.text !== "string") return;
      turnText = msg.text;
    }

    const turnSkyId = p4 ? (msg.skyId ?? state.skyId) : null;

    try {
      const result = await runTurn(
        {
          text: turnText,
          modality: turnModality,
          images: msg.images,
          language: msg.language,
          skyId: turnSkyId,
          emit: (event: StreamEvent) => this.transport.send(connectionId, event),
        },
        this.deps,
      );
      if (turnModality === "voice" && p4?.tts && result.finalText) {
        try {
          const speech = await p4.tts.synthesize(result.finalText, { lang: result.turnLanguage?.lang });
          if (speech) {
            this.sendEvent(connectionId, state, "turn", "update", { speech: { format: speech.format, audioBase64: speech.audioBase64, engine: speech.engine, spokenText: speech.spokenText } });
            p4.log?.(`[voice] spoke reply (${speech.engine}, ${speech.format}, ${speech.spokenText.length} chars)`);
          }
        } catch (err) {
          p4.log?.(`[voice] TTS failed (reply already delivered as text): ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    } catch (err: any) {
      let errorMsg = err instanceof Error ? err.message : String(err);
      if (err && typeof err === "object" && "responseBody" in err && typeof err.responseBody === "string") {
        try {
          const parsed = JSON.parse(err.responseBody);
          if (Array.isArray(parsed) && parsed[0]?.error?.message) {
            errorMsg = parsed[0].error.message;
          } else if (parsed.error?.message) {
            errorMsg = parsed.error.message;
          } else {
            errorMsg = err.responseBody;
          }
        } catch {
          errorMsg = err.responseBody;
        }
      }
      this.sendEvent(connectionId, state, "turn", "error", { message: errorMsg });
    }
  }
}
