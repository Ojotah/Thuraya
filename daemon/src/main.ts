// Production entry point for the Thuraya daemon. Loads config, wires the runtime, resolves
// the private-tunnel bind (§10), starts the session-aware WebSocket server (§17.1 P4), and
// wires the REAL transport-backed confirmer (replacing denyByDefaultConfirmer). Runs until
// SIGTERM/SIGINT (suitable for systemd --user).
import { randomBytes } from "node:crypto";
import { buildRuntime, startWsServer } from "./daemon.ts";
import { loadConfig } from "./config.ts";
import { resolveBindHost, assertNoPublicExposure } from "./transport/bind.ts";
import { ConnectionHub } from "./transport/connections.ts";
import { TransportConfirmer } from "./permission/transport-confirmer.ts";

const PORT = Number(process.env.THURAYA_PORT ?? 8888);

async function main() {
  const config = loadConfig();
  console.error(`[thuraya] starting daemon — model=${config.model.chat} port=${PORT}`);

  const runtime = await buildRuntime(config, {
    log: (m) => console.error(m),
    withMcp: true,
  });

  const transportCfg = config.transport as { bind: string; publicPort: number | null; requireAuth?: boolean; authTokenEnv?: string };
  const resolved = resolveBindHost(transportCfg.bind);
  assertNoPublicExposure(resolved.host, transportCfg.publicPort);
  console.error(`[transport] bind interface "${transportCfg.bind}" -> ${resolved.host} — ${resolved.note}`);

  const requireAuth = transportCfg.requireAuth ?? true;
  const authTokenEnv = transportCfg.authTokenEnv ?? "THURAYA_TRANSPORT_TOKEN";
  const authToken = process.env[authTokenEnv] ?? randomBytes(16).toString("hex");
  if (!process.env[authTokenEnv]) {
    console.error(
      `[transport] no ${authTokenEnv} set — generated a pairing token for this run. Give it to each client:\n` +
        `  ${authToken}`,
    );
  }

  const hub = new ConnectionHub();
  const wss = startWsServer(runtime.deps, PORT, resolved.host, {
    hub,
    skyEngine: runtime.skyEngine,
    starEngine: runtime.starEngine,
    deviceStore: runtime.deviceStore,
    requireAuth,
    authToken,
    log: (m) => console.error(m),
  });
  console.error(`[thuraya] listening on ws://${resolved.host}:${PORT} (auth ${requireAuth ? "REQUIRED" : "disabled"})`);

  // Replace the deny-by-default confirmer (§P2) with the real transport round trip (§4.3, §8).
  const confirmTimeoutMs = process.env.THURAYA_CONFIRM_TIMEOUT_MS ? Number(process.env.THURAYA_CONFIRM_TIMEOUT_MS) : undefined;
  runtime.engine.setConfirmer(new TransportConfirmer(hub, { log: (m) => console.error(m), timeoutMs: confirmTimeoutMs }));
  console.error("[thuraya] real confirmer wired: destructive/system actions now round-trip to a connected client");

  async function shutdown(sig: string) {
    console.error(`[thuraya] received ${sig}, shutting down…`);
    await runtime.close();
    wss.close();
    process.exit(0);
  }

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((err) => {
  console.error("[thuraya] fatal:", err);
  process.exit(1);
});
