// Production entry point for the Thuraya daemon. Loads config, wires the runtime, resolves
// the private-tunnel bind (§10), starts the session-aware WebSocket server (§17.1 P4), and
// wires the REAL transport-backed confirmer (replacing denyByDefaultConfirmer). Runs until
// SIGTERM/SIGINT (suitable for systemd --user).
import { randomBytes } from "node:crypto";
import { loadConfig } from "./config.ts";
import { resolveBindHost, assertNoPublicExposure } from "./transport/bind.ts";
import { WebSocketDaemonTransport } from "./transport/ws.ts";
import { createDaemonRuntime } from "./runtime.ts";
import { NodeSqliteStorage } from "./storage/node-sqlite.ts";

const PORT = Number(process.env.THURAYA_PORT ?? 8888);

async function main() {
  const config = loadConfig();
  console.error(`[thuraya] starting standalone daemon — port=${PORT}`);

  const transportCfg = config.transport as { bind: string; publicPort: number | null; requireAuth?: boolean; authTokenEnv?: string };
  const resolved = resolveBindHost(transportCfg.bind);
  assertNoPublicExposure(resolved.host, transportCfg.publicPort);

  const requireAuth = transportCfg.requireAuth ?? true;
  const authTokenEnv = transportCfg.authTokenEnv ?? "THURAYA_TRANSPORT_TOKEN";
  const authToken = process.env[authTokenEnv] ?? randomBytes(16).toString("hex");

  if (!process.env[authTokenEnv]) {
    console.error(
      `[transport] no ${authTokenEnv} set — generated a pairing token for this run. Give it to each client:\n  ${authToken}`,
    );
  }

  const transport = new WebSocketDaemonTransport(PORT, resolved.host, {
    requireAuth,
    authToken,
    log: (m) => console.error(m)
  });

  const storage = new NodeSqliteStorage();
  storage.init();

  const runtime = await createDaemonRuntime({
    transport,
    storage,
    log: (m) => console.error(m)
  });

  await runtime.start();
  console.error(`[thuraya] listening on ws://${resolved.host}:${PORT} (auth ${requireAuth ? "REQUIRED" : "disabled"})`);

  async function shutdown(sig: string) {
    console.error(`\n[thuraya] received ${sig}, shutting down…`);
    await runtime.stop();
    await runtime.dispose();
    process.exit(0);
  }

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((err) => {
  console.error("[thuraya] fatal:", err);
  process.exit(1);
});
