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
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createReadStream, existsSync, statSync, realpathSync } from "node:fs";
import { extname, resolve as pathResolve } from "node:path";
import { homedir, tmpdir } from "node:os";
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
import type { SttEngine, TtsEngine } from "../voice/engines.ts";

export interface P4TransportOptions {
  hub: ConnectionHub;
  skyEngine: SkyEngine;
  starEngine?: StarEngine;
  deviceStore: DeviceStore;
  /** Phase 2: daemon-side voice engines (endpoint mode); browser mode leaves both to the client. */
  stt?: SttEngine;
  tts?: TtsEngine;
  /** Phase 2: interaction/language config snapshot sent on hello so the client can arm the
   *  wake word / default voice mode / numerals policy without a second channel. */
  clientConfig?: { interaction: Record<string, unknown>; language: Record<string, unknown> };
  /** Require every hello's `token` to match `authToken`. Default true. */
  requireAuth?: boolean;
  authToken?: string;
  /** Phase 5: apply + persist a validated settings patch (set-config). Returns the fresh
   *  client config snapshot to broadcast. Absent = settings channel disabled. */
  applySettings?: (patch: Record<string, unknown>) => Record<string, unknown>;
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
  // chat/voice-turn (Phase 2): explicit request language (e.g. the STT locale)
  language?: string;
  // voice-turn (Phase 2): one recorded utterance for daemon-side (endpoint-mode) STT
  audioBase64?: string;
  mime?: string;
  // elicit-response (Phase 2): the user's answer to the model's clarifying question
  answer?: string;
  answerModality?: "text" | "voice" | "tap";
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
  // ui-tool (Phase 4) — a UI surface invoking one registered tool directly (still choke-pointed)
  tool?: string;
  args?: Record<string, unknown>;
  // set-config (Phase 5) — a settings patch (config keys only, schema-validated before persisting)
  patch?: Record<string, unknown>;
  // star-close (followup) — user-initiated permanent removal of a model-lit star (persisted)
  starId?: string;
}

// ── Phase 4: the HTTP file endpoint that feeds the binary viewers ─────────────────────
// GET /file?path=<abs>&token=<pairing token> streams a local file (image/PDF/video/audio…)
// with content-type + Range support, so the client's viewers can show REAL bytes. Same trust
// model as the WS: the pairing token gates it; paths are confined to the user's home + tmp
// (the same universe the read-tier file tools live in), symlinks resolved first.
const MIME: Record<string, string> = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp",
  ".svg": "image/svg+xml", ".bmp": "image/bmp", ".ico": "image/x-icon", ".avif": "image/avif",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4", ".webm": "video/webm", ".mkv": "video/x-matroska", ".mov": "video/quicktime",
  ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".oga": "audio/ogg", ".wav": "audio/wav", ".flac": "audio/flac", ".m4a": "audio/mp4",
  ".json": "application/json", ".md": "text/markdown; charset=utf-8", ".txt": "text/plain; charset=utf-8",
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".csv": "text/csv; charset=utf-8",
  ".zip": "application/zip", ".tar": "application/x-tar", ".gz": "application/gzip",
};

function fileAllowed(p: string): boolean {
  const roots = [homedir(), tmpdir(), "/tmp"];
  return roots.some((root) => p === root || p.startsWith(root.endsWith("/") ? root : root + "/"));
}

function handleFileRequest(req: IncomingMessage, res: ServerResponse, authToken: string | undefined, requireAuth: boolean, log: (m: string) => void): void {
  const url = new URL(req.url ?? "/", "http://local");
  if (url.pathname !== "/file" || req.method !== "GET") {
    res.writeHead(404).end("not found");
    return;
  }
  if (requireAuth && url.searchParams.get("token") !== authToken) {
    res.writeHead(401).end("bad token");
    return;
  }
  const rawPath = url.searchParams.get("path") ?? "";
  let real: string;
  try {
    real = realpathSync(pathResolve(rawPath));
  } catch {
    res.writeHead(404).end("no such file");
    return;
  }
  if (!fileAllowed(real)) {
    log(`[transport] /file REFUSED outside allowed roots: ${real}`);
    res.writeHead(403).end("path not allowed");
    return;
  }
  let st;
  try {
    st = statSync(real);
  } catch {
    res.writeHead(404).end("no such file");
    return;
  }
  if (!st.isFile()) {
    res.writeHead(403).end("not a regular file");
    return;
  }
  const type = MIME[extname(real).toLowerCase()] ?? "application/octet-stream";
  const range = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, st.size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1;
    if (start > end || start >= st.size) {
      res.writeHead(416, { "Content-Range": `bytes */${st.size}` }).end();
      return;
    }
    res.writeHead(206, {
      "Content-Type": type,
      "Content-Length": end - start + 1,
      "Content-Range": `bytes ${start}-${end}/${st.size}`,
      "Accept-Ranges": "bytes",
    });
    createReadStream(real, { start, end }).pipe(res);
  } else {
    res.writeHead(200, { "Content-Type": type, "Content-Length": st.size, "Accept-Ranges": "bytes" });
    createReadStream(real).pipe(res);
  }
}

export function startWsServer(deps: OrchestratorDeps, port: number, host = "127.0.0.1", p4?: P4TransportOptions): WebSocketServer {
  const requireAuth = p4?.requireAuth ?? true;
  const log = p4?.log ?? (() => {});
  // Phase 4: the WS now rides an explicit HTTP server so the SAME port also serves /file —
  // the binary-content path for the viewers (images/PDF/video/audio). Legacy callers see no
  // API change; wss.close() closes the HTTP server with it.
  const httpServer = createServer((req, res) => handleFileRequest(req, res, p4?.authToken, requireAuth && !!p4, log));
  const wss = new WebSocketServer({ server: httpServer });
  httpServer.listen(port, host);
  const realClose = wss.close.bind(wss);
  wss.close = ((cb?: (err?: Error) => void) => {
    realClose((err?: Error) => {
      httpServer.close();
      cb?.(err);
    });
    return wss;
  }) as typeof wss.close;
  armTerminalRouting();

  // Phase 4: star events born OUTSIDE a turn (background research progress, scheduled agents)
  // still reach the sky's devices. During a turn the same event also rides the turn stream;
  // the client dedupes by (starId, revision) — revisions are monotonic per star.
  let bgStarSeq = 0;
  const unsubscribeStars =
    p4?.starEngine && p4.hub
      ? p4.starEngine.subscribe((ev) => {
          p4.hub.broadcastToSky(
            ev.skyId,
            assertStreamEvent<StreamEvent>({ channel: "stars", seq: bgStarSeq++, event: "star", payload: { starEvent: ev } }),
          );
        })
      : () => {};
  wss.on("close", () => unsubscribeStars());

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
        sendEvent("session", "update", {
          deviceId, skyId, resumed, historyLength: history.length, history, peers, skies, stars,
          // Phase 2 (additive): restore the sky's arrangement direction + hand the client its
          // interaction/language config (wake word, default mode, voice engines, numerals).
          skyLanguage: sky.language ?? null,
          skyDirection: sky.direction ?? null,
          ...(p4.clientConfig ? { config: p4.clientConfig } : {}),
        });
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

      // ── Phase 2: elicitation round trip response (the user's answer) ────────────
      if (p4 && msg.type === "elicit-response" && msg.requestId) {
        const matched = p4.hub.resolveElicit(msg.requestId, {
          answer: String(msg.answer ?? ""),
          modality: msg.answerModality ?? "text",
        });
        log(`[transport] elicit-response ${msg.requestId} from ${deviceId}: "${String(msg.answer ?? "").slice(0, 60)}" matched=${matched}`);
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

      // ── Phase 4: ui-tool — a UI surface (file browser, widgets, control panels, model
      // picker, budget board) invoking ONE registered tool directly, without a model turn.
      // Still the single choke point: the call goes through engine.guardExecute — tiers,
      // confirmation round trips, snapshots, and audit apply exactly as for a model call.
      if (msg.type === "ui-tool" && typeof msg.tool === "string" && msg.requestId) {
        if (p4 && !authenticated) return;
        const respond = (payload: Record<string, unknown>) =>
          sendEvent("ui", "update", { requestId: msg.requestId, tool: msg.tool, ...payload });
        const tool = deps.registry.get(msg.tool);
        if (!tool) {
          respond({ ok: false, error: `No tool "${msg.tool}"` });
          return;
        }
        const call = { id: `ui-${randomUUID().slice(0, 8)}`, name: msg.tool, args: msg.args ?? {} };
        try {
          if (deps.engine) {
            const guard = await deps.engine.guardExecute(tool, call, { modality: "text", skyId: skyId ?? msg.skyId ?? null, untrusted: false });
            respond({ ok: !guard.error, content: guard.content, ...(guard.error ? { error: guard.error.message } : {}), tier: guard.effectiveTier });
            log(`[transport] ui-tool ${msg.tool} by ${deviceId ?? "(legacy)"} -> ${guard.outcome} tier=${guard.effectiveTier}`);
          } else {
            const content = await tool.execute(call.args, { skyId: skyId ?? msg.skyId ?? null, modality: "text" });
            respond({ ok: true, content, tier: tool.tier });
          }
        } catch (err) {
          respond({ ok: false, error: err instanceof Error ? err.message : String(err) });
        }
        return;
      }

      // ── Phase 5: set-config — the settings star writing config keys. The patch is deep-merged
      // and validated against the FROZEN config schema before persisting (invariant #2); the
      // fresh snapshot is broadcast to every device on this sky so all settings surfaces agree.
      if (p4 && msg.type === "set-config" && msg.patch && typeof msg.patch === "object") {
        if (!p4.applySettings) {
          sendEvent("config", "error", { message: "Settings channel is not wired on this transport." });
          return;
        }
        try {
          const snapshot = p4.applySettings(msg.patch);
          const frame = assertStreamEvent<StreamEvent>({
            channel: "config",
            seq: seqCounters.get("config") ?? 0,
            event: "update",
            payload: { config: snapshot },
          });
          seqCounters.set("config", (seqCounters.get("config") ?? 0) + 1);
          if (skyId) p4.hub.broadcastToSky(skyId, frame);
          else send(frame);
          log(`[transport] set-config by ${deviceId}: ${Object.keys(msg.patch).join(", ")}`);
        } catch (err) {
          sendEvent("config", "error", { message: `Settings rejected: ${err instanceof Error ? err.message : String(err)}` });
        }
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

        // User closed a star via its window control: delete it on the daemon so it does NOT
        // return as an open window on the next resume (the "deletion returns on refresh" bug).
        if (msg.type === "star-close" && msg.starId && p4.starEngine) {
          try {
            const removed = p4.starEngine.delete(skyId!, msg.starId);
            log(`[transport] star-close ${msg.starId} in ${skyId} removed=${removed}`);
          } catch (err) {
            log(`[transport] star-close failed: ${err instanceof Error ? err.message : String(err)}`);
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

      // ── Phase 2: voice-turn — one recorded utterance, transcribed daemon-side ───
      // Only meaningful when interaction.stt = "endpoint:<id>" (e.g. a local whisper server
      // for offline voice). In "browser" mode the client transcribes with Web Speech and
      // sends an ordinary chat frame with modality:"voice" — both paths converge on runTurn,
      // indistinguishable to the model beyond the envelope's modality tag.
      let turnText: string | null = null;
      let turnModality: TurnInput["modality"] = msg.modality ?? "text";
      if (msg.type === "voice-turn" && typeof msg.audioBase64 === "string") {
        if (!p4?.stt || p4.stt.mode !== "endpoint") {
          sendEvent("turn", "error", {
            message: `voice-turn needs interaction.stt = "endpoint:<providerId>" (current mode: ${p4?.stt?.mode ?? "none"}). In "browser" mode transcribe client-side and send a chat frame with modality:"voice".`,
          });
          return;
        }
        try {
          const t = await p4.stt.transcribe(Buffer.from(msg.audioBase64, "base64"), { mime: msg.mime, langHint: msg.language });
          if (!t || !t.text) {
            sendEvent("turn", "error", { message: "STT produced no text for this utterance." });
            return;
          }
          sendEvent("turn", "update", { transcript: { text: t.text, engine: t.engine, ...(t.lang ? { lang: t.lang } : {}) } });
          log(`[voice] transcript (${t.engine}): "${t.text.slice(0, 80)}"`);
          turnText = t.text;
          turnModality = "voice";
        } catch (err) {
          sendEvent("turn", "error", { message: `STT failed: ${err instanceof Error ? err.message : String(err)}` });
          return;
        }
      }

      // ── chat (both legacy and P4 mode) + the transcribed voice-turn ─────────────
      if (turnText === null) {
        if (msg.type !== "chat" || typeof msg.text !== "string") return;
        turnText = msg.text;
      }

      // Persistence moved into runTurn (Phase 1 context feedback): when deps carry a session
      // engine, the orchestrator itself loads sky history into the model call and appends the
      // user/assistant turns — every transport gets context feedback for free, exactly once.
      const turnSkyId = p4 ? (msg.skyId ?? skyId) : null;

      try {
        const result = await runTurn(
          {
            text: turnText,
            modality: turnModality,
            images: msg.images,
            language: msg.language,
            skyId: turnSkyId,
            emit: (event: StreamEvent) => send(event),
          },
          deps,
        );
        // Phase 2: speak the reply to a VOICE turn when TTS runs daemon-side (endpoint mode).
        // Think-tags/markdown are stripped inside synthesize(); browser mode returns null and
        // the client speaks with its own speechSynthesis instead.
        if (turnModality === "voice" && p4?.tts && result.finalText) {
          try {
            const speech = await p4.tts.synthesize(result.finalText, { lang: result.turnLanguage?.lang });
            if (speech) {
              sendEvent("turn", "update", { speech: { format: speech.format, audioBase64: speech.audioBase64, engine: speech.engine, spokenText: speech.spokenText } });
              log(`[voice] spoke reply (${speech.engine}, ${speech.format}, ${speech.spokenText.length} chars)`);
            }
          } catch (err) {
            log(`[voice] TTS failed (reply already delivered as text): ${err instanceof Error ? err.message : String(err)}`);
          }
        }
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
