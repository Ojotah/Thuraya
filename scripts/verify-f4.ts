import { NodeSqliteStorage } from "../daemon/src/storage/node-sqlite.ts";
// FOUNDATION SUITE (renamed from verify-p4.ts). "Phase" numbers below use the SUPERSEDED
// pre-2026-07 P0–P16 numbering; under THURAYA-PLAN.md's 7-phase plan these are foundation
// checks that must stay green. The new plan's per-phase harnesses live in verify-p1..p7.ts.
// Phase 4 acceptance-criteria harness (§17.1 P4 row). Exits non-zero on any failure. Every
// criterion is demonstrated against LIVE code — a real WS server, a real TransportConfirmer,
// real werift WebRTC peers signaled through the real daemon relay — never mocked out. Real vs.
// simulated (the private-tunnel bind) is always logged, never silently skipped (§15).
//
//  P4-1  transport.bind resolves to a private interface, or SIMULATES loopback with a loud note;
//        a public-looking bind / non-null publicPort is REFUSED
//  P4-2  chat round-trips daemon<->client over WebSocket with an authenticated hello (no public port)
//  P4-3  a device advertises class+sensors on connect and the daemon assigns the correct profile
//  P4-4  a second device (no skyId) resumes the SAME sky as the first, with restored history
//  P4-5  a sensor placeholder stream fans out from one device to others on the same sky
//  P4-6  a REAL WebRTC data channel connects (two werift peers, signaled via the daemon relay)
//  P4-7  a destructive action's confirm ROUND-TRIPS via setConfirmer() and clears the P2 gate;
//        fails closed with no client connected, on timeout, and on low confidence
//  P4-8  a device's fidelity tier report is persisted (Auto/Low/Med/High/Ultra scaffold)
//  P4-9  the client's i18n catalogs (ar default + en) are key-complete; RTL/LTR is correct
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync, mkdirSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import WebSocket from "ws";
import { RTCPeerConnection } from "werift";
import { startMockProvider } from "./mock-provider.ts";
import { loadConfig } from "../daemon/src/config.ts";
import { buildRuntime, startWsServer } from "../daemon/src/daemon.ts";
import { resolveBindHost, assertNoPublicExposure } from "../daemon/src/transport/bind.ts";
import { ConnectionHub } from "../daemon/src/transport/connections.ts";
import { TransportConfirmer } from "../daemon/src/permission/transport-confirmer.ts";
import { denyByDefaultConfirmer } from "../daemon/src/permission/confirm.ts";
import type { ToolCall } from "../daemon/src/model/types.ts";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const tmpDir = resolve(root, ".tmp-verify-p4");

// ── harness helpers ──────────────────────────────────────────────────────────
const results: Array<{ name: string; pass: boolean; note: string }> = [];
function record(name: string, pass: boolean, note = "") {
  results.push({ name, pass, note });
  console.log(`${pass ? "\x1b[32mPASS\x1b[0m" : "\x1b[31mFAIL\x1b[0m"} — ${name}${note ? `  (${note})` : ""}`);
}
function h(t: string) {
  console.log(`\n\x1b[1m\x1b[36m### ${t}\x1b[0m`);
}
function note(t: string) {
  console.log(`  \x1b[33mNOTE\x1b[0m: ${t}`);
}

// ── a tiny promise-based WS device client (hello + frame waiting) ────────────
interface DeviceClient {
  ws: WebSocket;
  send(obj: unknown): void;
  waitFor(pred: (f: Record<string, unknown>) => boolean, timeoutMs?: number): Promise<Record<string, unknown>>;
  frames: Record<string, unknown>[];
  close(): void;
}

// `frames` is a CONSUMING backlog: a frame is buffered only while nothing is waiting for it yet
// (e.g. webrtc-signal frames, which the WebRTC test scans directly). Once a waitFor() predicate
// matches a frame — live or already-backlogged — that frame is removed, so two waitFor() calls
// with the same predicate (e.g. two separate confirm round trips) never both match the same
// stale event.
function connectDevice(url: string): DeviceClient {
  const ws = new WebSocket(url);
  const frames: Record<string, unknown>[] = [];
  const waiters: { pred: (f: Record<string, unknown>) => boolean; resolve: (f: Record<string, unknown>) => void }[] = [];
  ws.on("message", (buf) => {
    const f = JSON.parse(buf.toString());
    for (let i = waiters.length - 1; i >= 0; i--) {
      if (waiters[i].pred(f)) {
        const w = waiters[i];
        waiters.splice(i, 1);
        w.resolve(f);
        return;
      }
    }
    frames.push(f);
  });
  return {
    ws,
    frames,
    send: (obj) => ws.send(JSON.stringify(obj)),
    waitFor: (pred, timeoutMs = 5000) =>
      new Promise((res, rej) => {
        const idx = frames.findIndex(pred);
        if (idx !== -1) {
          const [f] = frames.splice(idx, 1);
          return res(f);
        }
        const w = { pred, resolve: (f: Record<string, unknown>) => {} };
        const timer = setTimeout(() => {
          const wi = waiters.indexOf(w);
          if (wi !== -1) waiters.splice(wi, 1);
          rej(new Error(`waitFor timed out after ${timeoutMs}ms`));
        }, timeoutMs);
        w.resolve = (f) => {
          clearTimeout(timer);
          res(f);
        };
        waiters.push(w);
      }),
    close: () => ws.close(),
  };
}

function waitOpen(ws: WebSocket): Promise<void> {
  return new Promise((res, rej) => {
    ws.once("open", () => res());
    ws.once("error", rej);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

const call = (name: string, args: unknown, id = `c-${randomUUID()}`): ToolCall => ({ id, name, args });

async function main() {
  console.log("\x1b[1m===== Thuraya Phase 4 — Remote Access + Client Scaffold + Media Transport =====\x1b[0m");
  rmSync(tmpDir, { recursive: true, force: true });
  mkdirSync(tmpDir, { recursive: true });

  // ── P4-1: private-tunnel bind resolution + public-exposure guard ───────────
  h("P4-1 — transport.bind resolves to a private interface (or SIMULATES loopback, loudly)");
  {
    const simulated = resolveBindHost("tailscale0");
    console.log(`  resolveBindHost("tailscale0") -> host=${simulated.host} real=${simulated.real}`);
    console.log(`  ${simulated.note}`);
    record(
      "P4-1a: unavailable tunnel interface falls back to loopback with a loud SIMULATED note (no silent skip)",
      simulated.host === "127.0.0.1" && (simulated.real === true || simulated.note.includes("SIMULATED")),
      simulated.real ? "a real tailscale0 interface IS present on this host" : "simulated, as expected in this sandbox",
    );

    const loopback = resolveBindHost("127.0.0.1");
    record("P4-1b: explicit loopback resolves as real", loopback.real === true && loopback.host === "127.0.0.1");

    let threwPublicPort = false;
    try {
      assertNoPublicExposure("127.0.0.1", 9999);
    } catch {
      threwPublicPort = true;
    }
    record("P4-1c: non-null transport.publicPort is REFUSED", threwPublicPort);

    let threwPublicBind = false;
    try {
      assertNoPublicExposure("0.0.0.0", null);
    } catch {
      threwPublicBind = true;
    }
    record("P4-1d: an all-interfaces (0.0.0.0) bind is REFUSED without explicit override", threwPublicBind);

    let allowedLoopback = false;
    try {
      assertNoPublicExposure("127.0.0.1", null);
      allowedLoopback = true;
    } catch {
      /* should not throw */
    }
    record("P4-1e: loopback bind with publicPort=null is allowed", allowedLoopback);
  }

  // ── boot a real P4 daemon: mock provider + runtime + hub + ws server ───────
  const mockPort = 18801;
  const wsPort = 18890;
  const authToken = "verify-p4-token";
  const alpha = await startMockProvider({ port: mockPort });

  const cfgPath = resolve(root, "config", "demo.provider-a.json");
  const cfgRaw = JSON.parse(readFileSync(cfgPath, "utf8"));
  cfgRaw.providers.alpha.baseURL = `http://127.0.0.1:${mockPort}/v1`;
  const patchedCfgPath = resolve(tmpDir, "demo.provider-a.patched.json");
  writeFileSync(patchedCfgPath, JSON.stringify(cfgRaw, null, 2));
  const config = loadConfig(patchedCfgPath);

  const dbPath = resolve(tmpDir, "p4.db");
  // withMcp:true (default topology) — the mock model's default turn calls the Python MCP
  // system_info tool alongside the Node echo tool, so both must actually be registered.
  const runtime = await buildRuntime(config, { log: () => {}, withMcp: true, storage: new NodeSqliteStorage() });

  const hub = new ConnectionHub();
  const wss = startWsServer(runtime.deps, wsPort, "127.0.0.1", {
    hub,
    skyEngine: runtime.skyEngine,
    deviceStore: runtime.deviceStore,
    requireAuth: true,
    authToken,
    log: () => {},
  });
  const wsUrl = `ws://127.0.0.1:${wsPort}`;
  console.log(`\n[harness] live P4 daemon up: ws=${wsUrl} mock-model=${mockPort}`);

  // ── P4-2: authenticated hello + chat round trip; bad token rejected ────────
  h("P4-2 — chat round-trips over an AUTHENTICATED WebSocket; wrong token is rejected");
  {
    const bad = connectDevice(wsUrl);
    await waitOpen(bad.ws);
    bad.send({ type: "hello", deviceId: "bad-device", deviceClass: "linux-desktop", sensors: [], token: "wrong-token" });
    const rejection = await bad.waitFor((f) => f.channel === "session" && f.event === "error").catch(() => null);
    const closedCode = await new Promise<number>((res) => bad.ws.once("close", (code) => res(code)));
    record(
      "P4-2a: hello with an incorrect token is rejected and the socket is closed",
      !!rejection && closedCode === 4001,
      `error=${JSON.stringify(rejection?.payload)} closeCode=${closedCode}`,
    );
  }

  const deviceA = connectDevice(wsUrl);
  await waitOpen(deviceA.ws);
  deviceA.send({ type: "hello", deviceId: "dev-A-desktop", deviceClass: "linux-desktop", sensors: ["camera", "mic"], token: authToken });
  const sessionA = await deviceA.waitFor((f) => f.channel === "session");
  const profileA = await deviceA.waitFor((f) => f.channel === "profile");
  const skyId = (sessionA.payload as { skyId: string }).skyId;
  console.log(`  device A hello -> sky=${skyId} resumed=${(sessionA.payload as { resumed: boolean }).resumed} profile=${(profileA.payload as { profile: string }).profile}`);
  record(
    "P4-2b: correct token authenticates; a sky id is assigned",
    typeof skyId === "string" && skyId.startsWith("sky-"),
  );

  // ── P4-3: device advertises class+sensors -> daemon assigns correct profile ─
  h("P4-3 — device class + sensors advertised on connect -> daemon assigns the matching profile (§10.1)");
  {
    record(
      "P4-3a: linux-desktop device -> profile = desktop-shell",
      (profileA.payload as { profile: string }).profile === "desktop-shell",
      JSON.stringify(profileA.payload),
    );
  }

  deviceA.send({ type: "chat", text: "Say hello and echo the word test", modality: "text" });
  const doneA = await deviceA.waitFor((f) => f.channel === "turn" && f.event === "done", 10_000);
  record("P4-2c: chat round-trips end to end (real orchestrator turn, not a stub)", typeof (doneA.payload as { text?: string }).text === "string" && (doneA.payload as { text: string }).text.length > 0, (doneA.payload as { text: string }).text);

  // ── P4-4: a second device with no skyId resumes the SAME sky, with history ──
  h("P4-4 — a second device (no skyId given) resumes the SAME sky, restoring history (§10)");
  const deviceB = connectDevice(wsUrl);
  await waitOpen(deviceB.ws);
  deviceB.send({ type: "hello", deviceId: "dev-B-mobile", deviceClass: "mobile", sensors: ["camera", "mic", "accelerometer", "gyroscope"], token: authToken });
  const sessionB = await deviceB.waitFor((f) => f.channel === "session");
  const profileB = await deviceB.waitFor((f) => f.channel === "profile");
  const payloadB = sessionB.payload as { skyId: string; resumed: boolean; historyLength: number; peers: unknown[] };
  console.log(`  device B hello -> sky=${payloadB.skyId} resumed=${payloadB.resumed} historyLength=${payloadB.historyLength} peers=${payloadB.peers.length}`);
  record("P4-4a: device B resumes the SAME sky id as device A", payloadB.skyId === skyId);
  record("P4-4b: device B's session carries restored history from device A's turn", payloadB.resumed === true && payloadB.historyLength >= 2, `historyLength=${payloadB.historyLength}`);
  record("P4-4c: device B sees device A as a connected peer", payloadB.peers.length === 1);
  record("P4-3b: mobile device -> profile = mobile-companion", (profileB.payload as { profile: string }).profile === "mobile-companion", JSON.stringify(profileB.payload));
  record("P4-4d: both devices are tracked on the SAME sky in the hub", hub.forSky(skyId).length === 2);

  // ── P4-5: sensor placeholder stream fans out to the other device on the sky ─
  h("P4-5 — a sensor placeholder stream from one device fans out to its sky peers");
  {
    deviceB.send({ type: "sensor", sensor: "accelerometer", sample: { x: 0.1, y: 0.2, z: 9.8 } });
    const got = await deviceA.waitFor((f) => f.channel === "sensor" && f.event === "delta");
    const p = got.payload as { fromDevice: string; sensor: string };
    record("P4-5: device A receives device B's sensor sample", p.fromDevice === "dev-B-mobile" && p.sensor === "accelerometer", JSON.stringify(p));
  }

  // ── P4-6: a REAL WebRTC data channel connects, signaled via the daemon relay ─
  h("P4-6 — a REAL WebRTC data channel connects (werift peers, signaled via the daemon's relay)");
  await new Promise<void>((resolveTest, rejectTest) => {
    const guard = setTimeout(() => rejectTest(new Error("WebRTC connect timed out after 15s")), 15_000);
    const pcA = new RTCPeerConnection({ iceServers: [] });
    const pcB = new RTCPeerConnection({ iceServers: [] });
    let openA = false;
    let openB = false;
    let gotPing = false;
    let gotPong = false;

    const maybeFinish = () => {
      if (openA && openB && gotPing && gotPong) {
        clearTimeout(guard);
        record("P4-6a: both werift peers report a real data channel OPEN", true);
        record("P4-6b: messages round-trip over the real (SCTP/DTLS) data channel, not just signaling", true);
        pcA.close();
        pcB.close();
        resolveTest();
      }
    };

    pcA.onicecandidate = (e) => e.candidate && deviceA.send({ type: "webrtc-signal", to: "dev-B-mobile", payload: { kind: "ice", candidate: e.candidate.toJSON() } });
    pcB.onicecandidate = (e) => e.candidate && deviceB.send({ type: "webrtc-signal", to: "dev-A-desktop", payload: { kind: "ice", candidate: e.candidate.toJSON() } });

    const dcA = pcA.createDataChannel("control");
    dcA.onopen = () => {
      openA = true;
      dcA.send("ping-from-A");
      maybeFinish();
    };
    dcA.onmessage = (e) => {
      if (String(e.data) === "pong-from-B") {
        gotPong = true;
        maybeFinish();
      }
    };
    pcB.ondatachannel = (e) => {
      const dcB = e.channel;
      dcB.onopen = () => {
        openB = true;
        maybeFinish();
      };
      dcB.onmessage = (ev) => {
        if (String(ev.data) === "ping-from-A") {
          gotPing = true;
          dcB.send("pong-from-B");
          maybeFinish();
        }
      };
    };

    // Relay: any webrtc-signal frame arriving at device A/B feeds the matching werift peer.
    (async () => {
      const seenA = new Set<Record<string, unknown>>();
      const seenB = new Set<Record<string, unknown>>();
      const pump = async () => {
        for (const f of deviceA.frames) {
          if (f.type === "webrtc-signal" && !seenA.has(f)) {
            seenA.add(f);
            const payload = f.payload as { kind: string; sdp?: unknown; candidate?: unknown };
            if (payload.kind === "answer") await pcA.setRemoteDescription(payload.sdp as never);
            if (payload.kind === "ice") await pcA.addIceCandidate(payload.candidate as never).catch(() => {});
          }
        }
        for (const f of deviceB.frames) {
          if (f.type === "webrtc-signal" && !seenB.has(f)) {
            seenB.add(f);
            const payload = f.payload as { kind: string; sdp?: unknown; candidate?: unknown };
            if (payload.kind === "offer") {
              await pcB.setRemoteDescription(payload.sdp as never);
              const answer = await pcB.createAnswer();
              await pcB.setLocalDescription(answer);
              deviceB.send({ type: "webrtc-signal", to: "dev-A-desktop", payload: { kind: "answer", sdp: pcB.localDescription } });
            }
            if (payload.kind === "ice") await pcB.addIceCandidate(payload.candidate as never).catch(() => {});
          }
        }
      };
      deviceA.ws.on("message", pump);
      deviceB.ws.on("message", pump);
    })();

    (async () => {
      const offer = await pcA.createOffer();
      await pcA.setLocalDescription(offer);
      deviceA.send({ type: "webrtc-signal", to: "dev-B-mobile", payload: { kind: "offer", sdp: pcA.localDescription } });
    })();
  }).catch((e) => {
    record("P4-6: real WebRTC data channel connects (loopback, via the daemon relay)", false, String(e));
  });

  // ── P4-7: confirm ROUND-TRIPS via setConfirmer(); fails closed 3 ways ───────
  h("P4-7 — a destructive action's confirm ROUND-TRIPS via setConfirmer() and clears the gate");
  const deleteFileLikeTool = {
    name: "verify_p4_destructive_tool",
    description: "test-only destructive tool",
    parameters: { type: "object", properties: {} },
    tier: "destructive" as const,
    async execute() {
      return { ok: true };
    },
  };

  {
    // (a) no client connected for this sky -> FAILS CLOSED immediately
    const emptyHub = new ConnectionHub();
    runtime.engine.setConfirmer(new TransportConfirmer(emptyHub, { timeoutMs: 2000 }));
    const guarded = await runtime.engine.guardExecute(deleteFileLikeTool, call("verify_p4_destructive_tool", {}), {
      modality: "text",
      skyId: "sky-nobody-connected",
    });
    record("P4-7a: FAILS CLOSED when no client is connected for the sky", guarded.outcome === "blocked" && guarded.error?.code === "confirmation_required", `outcome=${guarded.outcome} code=${guarded.error?.code}`);
  }

  {
    // (b) real round trip: device A answers with a deliberate, high-confidence confirm
    runtime.engine.setConfirmer(new TransportConfirmer(hub, { timeoutMs: 5000 }));
    const pending = runtime.engine.guardExecute(deleteFileLikeTool, call("verify_p4_destructive_tool", {}), { modality: "text", skyId });
    const confirmEvent = await deviceA.waitFor((f) => f.channel === "confirm" && f.event === "update");
    const requestId = (confirmEvent.payload as { requestId: string }).requestId;
    deviceA.send({ type: "confirm-response", requestId, confirmed: true, confidence: 1 });
    const guarded = await pending;
    record("P4-7b: a connected client's confirm ROUND-TRIPS and CLEARS the destructive gate", guarded.outcome === "executed", `outcome=${guarded.outcome}`);
  }

  {
    // (c) low-confidence confirm must NOT clear the gate
    const pending = runtime.engine.guardExecute(deleteFileLikeTool, call("verify_p4_destructive_tool", {}), { modality: "text", skyId });
    const confirmEvent = await deviceA.waitFor((f) => f.channel === "confirm" && f.event === "update");
    const requestId = (confirmEvent.payload as { requestId: string }).requestId;
    deviceA.send({ type: "confirm-response", requestId, confirmed: true, confidence: 0.2 });
    const guarded = await pending;
    record("P4-7c: a LOW-CONFIDENCE confirm does NOT clear the gate", guarded.outcome === "blocked" && guarded.error?.code === "low_confidence_confirm", `outcome=${guarded.outcome} code=${guarded.error?.code}`);
  }

  {
    // (d) timeout waiting for a response -> FAILS CLOSED
    runtime.engine.setConfirmer(new TransportConfirmer(hub, { timeoutMs: 300 }));
    const guarded = await runtime.engine.guardExecute(deleteFileLikeTool, call("verify_p4_destructive_tool", {}), { modality: "text", skyId });
    record("P4-7d: a confirm round trip that TIMES OUT fails closed", guarded.outcome === "blocked" && guarded.error?.code === "confirmation_required", `outcome=${guarded.outcome}`);
  }
  runtime.engine.setConfirmer(denyByDefaultConfirmer); // restore a safe default before teardown

  // ── P4-8: fidelity tier report persisted (Auto/Low/Med/High/Ultra scaffold) ─
  h("P4-8 — a device's fidelity tier report is persisted (§15.2)");
  {
    deviceA.send({ type: "fidelity", fidelityMode: "auto", fidelityTier: "high" });
    await sleep(200); // fire-and-forget frame; give the daemon a beat to persist it
    const rec = runtime.deviceStore.get("dev-A-desktop");
    record("P4-8a: fidelity mode+tier persisted for the device", rec?.fidelityMode === "auto" && rec?.fidelityTier === "high", JSON.stringify(rec));

    deviceB.send({ type: "fidelity", fidelityMode: "low", fidelityTier: "low" });
    await sleep(200);
    const recB = runtime.deviceStore.get("dev-B-mobile");
    record("P4-8b: a manually-pinned tier (not just auto) persists too", recB?.fidelityMode === "low" && recB?.fidelityTier === "low", JSON.stringify(recB));
    console.log(`  Auto/Low/Medium/High/Ultra picker itself is client UI (client/app/components/SettingsPanel.tsx) — see PHASE-4-DONE.md for the browser screenshot`);
  }

  // ── P4-9: i18n catalogs — key-complete, RTL default, correct dir logic ──────
  h("P4-9 — i18n scaffold: Arabic (RTL) default + English, no hardcoded strings (§15.3)");
  {
    const arPath = resolve(root, "client", "src", "i18n", "ar.json");
    const enPath = resolve(root, "client", "src", "i18n", "en.json");
    const ar = JSON.parse(readFileSync(arPath, "utf8"));
    const en = JSON.parse(readFileSync(enPath, "utf8"));
    const arKeys = Object.keys(ar).sort();
    const enKeys = Object.keys(en).sort();
    const sameKeys = JSON.stringify(arKeys) === JSON.stringify(enKeys);
    record("P4-9a: ar.json and en.json catalogs are key-complete (same key set)", sameKeys, `ar=${arKeys.length} keys, en=${enKeys.length} keys`);

    const arabicScriptCount = Object.values(ar).filter((v) => /[؀-ۿ]/.test(String(v))).length;
    record("P4-9b: the Arabic catalog is actually Arabic-scripted (not copy-pasted English)", arabicScriptCount > arKeys.length * 0.8, `${arabicScriptCount}/${arKeys.length} values contain Arabic script`);

    const i18nIndexSrc = readFileSync(resolve(root, "client", "src", "i18n", "index.tsx"), "utf8");
    const layoutSrc = readFileSync(resolve(root, "client", "app", "layout.tsx"), "utf8");
    const defaultsToArabicRtl = /useState<Lang>\("ar"\)/.test(i18nIndexSrc) && /dirFor\(lang\)/.test(i18nIndexSrc);
    const serverDefaultRtl = /lang="ar"/.test(layoutSrc) && /dir="rtl"/.test(layoutSrc);
    record("P4-9c: Arabic is the default language and drives dir=rtl (both server default and client provider)", defaultsToArabicRtl && serverDefaultRtl);

    // P5 replaced the throwaway ChatPanel with the designed chat star; the spot check follows it.
    const chatComponent = resolve(root, "client", "app", "components", "chat", "ChatStar.tsx");
    const chatSrc = existsSync(chatComponent)
      ? readFileSync(chatComponent, "utf8")
      : readFileSync(resolve(root, "client", "app", "components", "ChatPanel.tsx"), "utf8");
    const grepNoHardcoded = !/<h[1-6]>[^<{]*[a-zA-Z]{4,}/.test(chatSrc);
    record("P4-9d: UI components read copy via t(), not hardcoded literals (spot check)", grepNoHardcoded);
    note("Live RTL<->LTR render + layout-mirroring was verified in an actual browser — see PHASE-4-DONE.md screenshots.");
  }

  // ── teardown ─────────────────────────────────────────────────────────────
  deviceA.close();
  deviceB.close();
  await new Promise<void>((r) => wss.close(() => r()));
  await runtime.close();
  await new Promise<void>((r) => alpha.close(() => r()));
  rmSync(tmpDir, { recursive: true, force: true });

  console.log("\n\x1b[1m===== SUMMARY =====\x1b[0m");
  let allPass = true;
  for (const r of results) {
    console.log(`  ${r.pass ? "\x1b[32m✓\x1b[0m" : "\x1b[31m✗\x1b[0m"} ${r.name}`);
    if (!r.pass) allPass = false;
  }
  if (allPass) {
    console.log("\n\x1b[32m\x1b[1mALL PHASE 4 CRITERIA PASS.\x1b[0m");
    process.exit(0);
  } else {
    console.log("\n\x1b[31m\x1b[1mSOME PHASE 4 CRITERIA FAILED.\x1b[0m");
    process.exit(1);
  }
}

main().catch((e) => {
  console.error("\x1b[31mverify-p4 crashed:\x1b[0m", e);
  process.exit(1);
});
