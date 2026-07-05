// The WebSocket transport (§18.6 walking-skeleton origin; §10/§17.1 P4 real session layer).
//
// Legacy mode (no 4th arg, used by verify-p0..p3 + skeleton.ts): identical to the Phase 0
// behavior — one frame type `{type:"chat", text, modality?, images?}`, one StreamEvent stream
// out. Nothing here changed for those callers; they keep working unmodified.
//
// P4 mode (4th arg supplied by main.ts): adds the real session-aware layer —
//   hello        -> auth + device-class/sensor advertisement (§10.1) + sky resume (§10)
//   chat         -> now scoped to the resumed sky, persisted via SkyEngine
//   confirm-response -> resolves an in-flight SecurityEngine confirmation (§4.3, §8)
//   webrtc-signal -> relayed offer/answer/ice between devices sharing a sky (§10)
//   sensor       -> a device's sensor placeholder, fanned out to its sky's other devices
//   fidelity     -> a device's detected/chosen fidelity tier (§15.2), persisted
import { randomUUID } from "node:crypto";
import { WebSocketServer, type WebSocket } from "ws";
import { assertStreamEvent, type StreamEvent } from "@thuraya/shared";
import { runTurn, type OrchestratorDeps, type TurnInput } from "../orchestrator.ts";
import { ConnectionHub } from "./connections.ts";
import type { SkyEngine } from "../session/engine.ts";
import { DeviceStore, type DeviceClass, type FidelityMode } from "../session/devices.ts";
import type { ConfirmationDecision } from "../permission/confirm.ts";
import { terminalSessions } from "../tools/terminal.ts";

// P14: route terminal session output to the socket that owns each session. Populated on
// terminal-open, cleared on terminal-close / disconnect. A single onData subscription (armed
// once) fans each chunk to the owning socket — the sessions live in the daemon and survive
// client reconnects (the client re-opens/re-attaches; scrollback is replayed on open).
const terminalRoutes = new Map<string, (obj: unknown) => void>();
let terminalArmed = false;
function armTerminalRouting(): void {
  if (terminalArmed) return;
  terminalArmed = true;
  terminalSessions.onData((ev) => {
    const route = terminalRoutes.get(ev.sessionId);
    if (route) route({ type: "terminal-data", ...ev });
  });
}

import { type StarEngine } from "../stars/engine.ts";

export interface P4TransportOptions {
  hub: ConnectionHub;
  skyEngine: SkyEngine;
  starEngine?: StarEngine;
  deviceStore: DeviceStore;
  /** Require every hello's `token` to match `authToken`. Default true. */
  requireAuth?: boolean;
  authToken?: string;
  log?: (m: string) => void;
}

export type ShellProfile = "desktop-shell" | "other-desktop-shell" | "mobile-companion";

export function profileFor(deviceClass: DeviceClass): ShellProfile {
  if (deviceClass === "mobile") return "mobile-companion";
  if (deviceClass === "linux-desktop") return "desktop-shell";
  return "other-desktop-shell";
}

interface ClientFrame {
  type?: string;
  // chat
  text?: string;
  modality?: TurnInput["modality"];
  images?: TurnInput["images"];
  skyId?: string;
  // hello
  deviceId?: string;
  deviceClass?: DeviceClass;
  sensors?: string[];
  token?: string;
  // confirm-response
  requestId?: string;
  confirmed?: boolean;
  confidence?: number;
  passphrase?: string;
  // webrtc-signal
  to?: string;
  payload?: unknown;
  // sensor
  sensor?: string;
  sample?: unknown;
  // fidelity
  fidelityMode?: FidelityMode;
  fidelityTier?: FidelityMode;
  // terminal (P14) — a first-party session the user opens in their own UI (auth'd socket)
  command?: string;
  cwd?: string;
  cols?: number;
  rows?: number;
  sessionId?: string;
  data?: string;
}

export function startWsServer(deps: OrchestratorDeps, port: number, host = "127.0.0.1", p4?: P4TransportOptions): WebSocketServer {
  const wss = new WebSocketServer({ port, host });
  const requireAuth = p4?.requireAuth ?? true;
  const log = p4?.log ?? (() => {});
  armTerminalRouting();

  wss.on("connection", (ws: WebSocket) => {
    let deviceId: string | null = null;
    let skyId: string | null = null;
    let authenticated = !p4; // legacy mode needs no handshake at all
    const ownedSessions = new Set<string>(); // terminal sessions this socket opened (P14)

    const seqCounters = new Map<string, number>();
    const send = (obj: unknown) => {
      try {
        ws.send(JSON.stringify(obj));
      } catch {
        /* socket closed mid-send */
      }
    };
    const sendEvent = (channel: string, event: StreamEvent["event"], payload: Record<string, unknown>) => {
      const seq = seqCounters.get(channel) ?? 0;
      seqCounters.set(channel, seq + 1);
      send(assertStreamEvent<StreamEvent>({ channel, seq, event, payload }));
    };

    ws.on("close", () => {
      // Terminal sessions live in the daemon so they survive a brief reconnect — but a socket
      // that goes away for good shouldn't leak child processes forever. Drop the route now; the
      // session keeps its scrollback and is re-attachable by sessionId on the next open.
      for (const sid of ownedSessions) terminalRoutes.delete(sid);
      ownedSessions.clear();
      if (p4 && deviceId) {
        p4.hub.unregister(deviceId);
        log(`[transport] device ${deviceId} disconnected`);
      }
    });

    ws.on("message", async (buf) => {
      let msg: ClientFrame;
      try {
        msg = JSON.parse(buf.toString());
      } catch {
        sendEvent("turn", "error", { message: "bad JSON" });
        return;
      }

      // ── P4: handshake — auth + device profile + sky resume (§10, §10.1) ────────
      if (p4 && msg.type === "hello") {
        if (requireAuth && msg.token !== p4.authToken) {
          sendEvent("session", "error", { message: "auth failed: missing or incorrect pairing token" });
          log(`[transport] REJECTED hello from ${msg.deviceId ?? "(unknown)"}: bad token`);
          ws.close(4001, "auth failed");
          return;
        }
        authenticated = true;
        deviceId = msg.deviceId ?? `device-${randomUUID()}`;
        const deviceClass: DeviceClass = msg.deviceClass ?? "other-desktop";
        const sensors = msg.sensors ?? [];

        const { sky, resumed } = p4.skyEngine.resumeOrCreateSky({ id: msg.skyId ?? null, deviceId });
        skyId = sky.id;

        p4.hub.register({ deviceId, deviceClass, sensors, skyId, ws, connectedAt: new Date().toISOString() });
        p4.deviceStore.upsert({ id: deviceId, deviceClass, sensors, lastSkyId: skyId });

        const history = p4.skyEngine.getContext(skyId);
        const peers = p4.hub
          .forSky(skyId)
          .filter((d) => d.deviceId !== deviceId)
          .map((d) => ({ deviceId: d.deviceId, deviceClass: d.deviceClass }));

        const skies = p4.skyEngine.listSkies();
        const stars = p4.starEngine?.list(skyId) ?? [];
        sendEvent("session", "update", { deviceId, skyId, resumed, historyLength: history.length, history, peers, skies, stars });
        sendEvent("profile", "update", { deviceId, deviceClass, sensors, profile: profileFor(deviceClass) });
        log(
          `[transport] hello: device=${deviceId} class=${deviceClass} sky=${skyId} resumed=${resumed} ` +
            `sensors=[${sensors.join(",")}] peers=${peers.length}`,
        );
        return;
      }

      if (p4 && !authenticated) {
        sendEvent("session", "error", { message: "not authenticated: send hello first" });
        return;
      }

      // ── P4: confirmation round trip response (§4.3, §8) ─────────────────────────
      if (p4 && msg.type === "confirm-response" && msg.requestId) {
        const decision: ConfirmationDecision = {
          confirmed: !!msg.confirmed,
          confidence: typeof msg.confidence === "number" ? msg.confidence : 0,
          modality: "text",
          passphrase: msg.passphrase,
        };
        const matched = p4.hub.resolveConfirm(msg.requestId, decision);
        log(
          `[transport] confirm-response ${msg.requestId} from ${deviceId}: confirmed=${decision.confirmed} ` +
            `confidence=${decision.confidence} matched=${matched}`,
        );
        return;
      }

      // ── P4: WebRTC signaling relay (§10) ────────────────────────────────────────
      if (p4 && msg.type === "webrtc-signal") {
        const n = p4.hub.relaySignal(deviceId!, msg.to, skyId!, msg.payload);
        log(`[transport] relayed webrtc-signal (${deviceId} -> ${msg.to ?? `sky ${skyId}`}), delivered=${n}`);
        return;
      }

      // ── P4: sensor placeholder stream, fanned out to the sky's other devices ────
      if (p4 && msg.type === "sensor") {
        p4.hub.broadcastToSky(
          skyId,
          assertStreamEvent<StreamEvent>({
            channel: "sensor",
            seq: seqCounters.get("sensor-out") ?? 0,
            event: "delta",
            payload: { fromDevice: deviceId, sensor: msg.sensor, sample: msg.sample as Record<string, unknown> },
          }),
          deviceId ?? undefined,
        );
        seqCounters.set("sensor-out", (seqCounters.get("sensor-out") ?? 0) + 1);
        return;
      }

      // ── P4: fidelity tier report (§15.2) ────────────────────────────────────────
      if (p4 && msg.type === "fidelity") {
        if (deviceId) {
          const existing = p4.hub.get(deviceId);
          p4.deviceStore.upsert({
            id: deviceId,
            deviceClass: existing?.deviceClass ?? "other-desktop",
            sensors: existing?.sensors ?? [],
            fidelityMode: msg.fidelityMode,
            fidelityTier: msg.fidelityTier,
            lastSkyId: skyId ?? undefined,
          });
        }
        log(`[transport] fidelity report from ${deviceId}: mode=${msg.fidelityMode} tier=${msg.fidelityTier}`);
        return;
      }

      // ── P14: developer terminal — a first-party session opened in the user's own (auth'd) UI.
      // Raw passthrough frames (like webrtc-signal), matched by type, not StreamEvent-shaped.
      if (msg.type === "terminal-open") {
        if (!authenticated) return;
        const id = terminalSessions.open(String(msg.command ?? ""), { cwd: msg.cwd, cols: msg.cols, rows: msg.rows });
        ownedSessions.add(id);
        terminalRoutes.set(id, send);
        send({ type: "terminal-opened", sessionId: id, scrollback: terminalSessions.getScrollback(id) ?? "" });
        log(`[transport] terminal-open ${id} by ${deviceId ?? "(legacy)"}`);
        return;
      }
      if (msg.type === "terminal-input" && msg.sessionId) {
        if (ownedSessions.has(msg.sessionId)) terminalSessions.write(msg.sessionId, String(msg.data ?? ""));
        return;
      }
      if (msg.type === "terminal-resize" && msg.sessionId && msg.cols && msg.rows) {
        if (ownedSessions.has(msg.sessionId)) terminalSessions.resize(msg.sessionId, msg.cols, msg.rows);
        return;
      }
      if (msg.type === "terminal-close" && msg.sessionId) {
        if (ownedSessions.has(msg.sessionId)) {
          terminalSessions.close(msg.sessionId);
          terminalRoutes.delete(msg.sessionId);
          ownedSessions.delete(msg.sessionId);
        }
        return;
      }

      // ── P4: sky switching and management (Phase 1) ──────────────────────────────────
      if (p4 && deviceId) {
        if (msg.type === "switch-sky" && msg.skyId) {
          if (msg.skyId === skyId) return; // already there
          
          const found = p4.skyEngine.resumeSky(msg.skyId);
          if (found) {
            skyId = found.id;
            const existing = p4.hub.get(deviceId);
            p4.hub.register({ deviceId, deviceClass: existing?.deviceClass ?? "other-desktop", sensors: existing?.sensors ?? [], skyId, ws, connectedAt: new Date().toISOString() });
            p4.deviceStore.upsert({ id: deviceId, deviceClass: existing?.deviceClass ?? "other-desktop", sensors: existing?.sensors ?? [], lastSkyId: skyId });
            
            const history = p4.skyEngine.getContext(skyId);
            const skies = p4.skyEngine.listSkies();
            const stars = p4.starEngine?.list(skyId) ?? [];
            sendEvent("session", "update", { deviceId, skyId, resumed: true, historyLength: history.length, history, peers: [], skies, stars });
          } else {
            // Just broadcast the new sky list to this device (so its UI can update)
            const history = p4.skyEngine.getContext(skyId!);
            const skies = p4.skyEngine.listSkies();
            const stars = p4.starEngine?.list(skyId!) ?? [];
            sendEvent("session", "update", { deviceId, skyId: skyId!, resumed: true, historyLength: history.length, history, peers: [], skies, stars });
          }
          return;
        }

        if (msg.type === "create-sky") {
          const sky = p4.skyEngine.createSky({ deviceId });
          skyId = sky.id;
          const existing = p4.hub.get(deviceId);
          p4.hub.register({ deviceId, deviceClass: existing?.deviceClass ?? "other-desktop", sensors: existing?.sensors ?? [], skyId, ws, connectedAt: new Date().toISOString() });
          p4.deviceStore.upsert({ id: deviceId, deviceClass: existing?.deviceClass ?? "other-desktop", sensors: existing?.sensors ?? [], lastSkyId: skyId });

          const history = p4.skyEngine.getContext(skyId);
          const skies = p4.skyEngine.listSkies();
          const stars = p4.starEngine?.list(skyId) ?? [];
          sendEvent("session", "update", { deviceId, skyId, resumed: false, historyLength: history.length, history, peers: [], skies, stars });
          return;
        }

        if (msg.type === "delete-sky" && msg.skyId) {
          p4.skyEngine.deleteSky(msg.skyId);
          if (skyId === msg.skyId) {
            const { sky, resumed } = p4.skyEngine.resumeOrCreateSky({ deviceId });
            skyId = sky.id;
            const existing = p4.hub.get(deviceId);
            p4.hub.register({ deviceId, deviceClass: existing?.deviceClass ?? "other-desktop", sensors: existing?.sensors ?? [], skyId, ws, connectedAt: new Date().toISOString() });
            p4.deviceStore.upsert({ id: deviceId, deviceClass: existing?.deviceClass ?? "other-desktop", sensors: existing?.sensors ?? [], lastSkyId: skyId });
            const history = p4.skyEngine.getContext(skyId);
            const skies = p4.skyEngine.listSkies();
            const stars = p4.starEngine?.list(skyId) ?? [];
            sendEvent("session", "update", { deviceId, skyId, resumed, historyLength: history.length, history, peers: [], skies, stars });
          } else {
            const history = p4.skyEngine.getContext(skyId!);
            const skies = p4.skyEngine.listSkies();
            const stars = p4.starEngine?.list(skyId!) ?? [];
            sendEvent("session", "update", { deviceId, skyId: skyId!, resumed: true, historyLength: history.length, history, peers: [], skies, stars });
          }
          return;
        }
      }

      // ── chat (both legacy and P4 mode) ──────────────────────────────────────────
      if (msg.type !== "chat" || typeof msg.text !== "string") return;

      // Persistence moved into runTurn (Phase 1 context feedback): when deps carry a session
      // engine, the orchestrator itself loads sky history into the model call and appends the
      // user/assistant turns — every transport gets context feedback for free, exactly once.
      const turnSkyId = p4 ? (msg.skyId ?? skyId) : null;

      try {
        await runTurn(
          {
            text: msg.text,
            modality: msg.modality ?? "text",
            images: msg.images,
            skyId: turnSkyId,
            emit: (event: StreamEvent) => send(event),
          },
          deps,
        );
      } catch (err: any) {
        let msg = err instanceof Error ? err.message : String(err);
        if (err && typeof err === "object" && "responseBody" in err && typeof err.responseBody === "string") {
          try {
            const parsed = JSON.parse(err.responseBody);
            if (Array.isArray(parsed) && parsed[0]?.error?.message) {
              msg = parsed[0].error.message;
            } else if (parsed.error?.message) {
              msg = parsed.error.message;
            } else {
              msg = err.responseBody;
            }
          } catch {
            msg = err.responseBody;
          }
        }
        sendEvent("turn", "error", { message: msg });
      }
    });
  });

  return wss;
}
