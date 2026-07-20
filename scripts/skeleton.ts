import { NodeSqliteStorage } from "../daemon/src/storage/node-sqlite.ts";
// The walking skeleton (§18.6), one command: `npm run skeleton`.
//
//   client text box --WS--> daemon --> Model Adapter (config-selected provider)
//     --> echo tool (Node) + system_info tool (Python MCP over stdio)
//     --> tool-result envelope (validated) --> rendered as a text display.
//
// Everything runs locally: the model is a config-selected offline OpenAI-compatible
// provider, so the full adapter/tool/envelope spine is exercised with no API key.
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { startMockProvider } from "./mock-provider.ts";
import { buildRuntime, startWsServer } from "../daemon/src/daemon.ts";
import { ask } from "../client/src/cli.ts";

const here = dirname(fileURLToPath(import.meta.url));
const configDir = resolve(here, "..", "config");
const WS_PORT = 8790;

async function main() {
  console.log("\x1b[1m=== Thuraya Phase 0 — Walking Skeleton ===\x1b[0m\n");

  // 1. Two offline providers stand in for two real providers (alpha:8801, beta:8802).
  const alpha = await startMockProvider({ port: 8801 });
  const beta = await startMockProvider({ port: 8802 });
  console.log("[mock] offline providers up on :8801 (alpha) and :8802 (beta)");

  // 2. Model chosen PURELY by config — demo.provider-a.json selects alpha/alpha-chat.
  process.env.THURAYA_CONFIG = resolve(configDir, "demo.provider-a.json");

  // 3. Build the daemon runtime (this launches the Python MCP sidecar over stdio).
  const runtime = await buildRuntime(undefined, { log: (m) => console.log(m), storage: new NodeSqliteStorage() });
  console.log(`[daemon] model (from config) = \x1b[33m${runtime.adapter.modelId}\x1b[0m`);
  console.log(`[daemon] capability flags = ${JSON.stringify(runtime.adapter.capabilities)}`);
  console.log(`[daemon] tools = ${runtime.registry.list().map((t) => `${t.name}[${t.tier}]`).join(", ")}\n`);

  // 4. Start the minimal WebSocket transport.
  const wss = startWsServer(runtime.deps, WS_PORT);
  console.log(`[transport] WebSocket listening on ws://127.0.0.1:${WS_PORT}\n`);

  // 5. The client text box sends one message and renders the round-trip.
  const result = await ask(`ws://127.0.0.1:${WS_PORT}`, "Echo 'hello' and report my system info.");

  console.log("\n\x1b[1m--- round-trip summary ---\x1b[0m");
  console.log(`tool-result envelopes: ${result.toolResults.length}`);
  for (const tr of result.toolResults) console.log(`  • ${tr.toolCallId}: ok=${tr.ok} tier=${tr.tier} display=${tr.display.kind}`);
  console.log(`final text display: "${result.finalText}"`);

  await new Promise<void>((r) => wss.close(() => r()));
  await runtime.close();
  await new Promise<void>((r) => alpha.close(() => r()));
  await new Promise<void>((r) => beta.close(() => r()));
  console.log("\n\x1b[32m✓ Walking skeleton round-tripped end to end.\x1b[0m");
}

const guard = setTimeout(() => {
  console.error("\x1b[31mSkeleton timed out after 60s.\x1b[0m");
  process.exit(1);
}, 60_000);

main()
  .then(() => {
    clearTimeout(guard);
    process.exit(0);
  })
  .catch((e) => {
    clearTimeout(guard);
    console.error("\x1b[31mSkeleton failed:\x1b[0m", e);
    process.exit(1);
  });
