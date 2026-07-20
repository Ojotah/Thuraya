import { NodeSqliteStorage } from "../daemon/src/storage/node-sqlite.ts";
// Real-model smoke test: run the ACTUAL daemon spine (buildRuntime -> WS -> client ask)
// against a live model from config/real.gemini.json — no mock providers.
//   Usage:  source .env.local && node --import tsx scripts/demo-gemini.ts ["your prompt"]
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildRuntime, startWsServer } from "../daemon/src/daemon.ts";
import { ask } from "../client/src/cli.ts";

const here = dirname(fileURLToPath(import.meta.url));
const configDir = resolve(here, "..", "config");
const WS_PORT = 8795;

async function main() {
  console.log("=== Thuraya — REAL model test (config/real.gemini.json) ===\n");
  process.env.THURAYA_CONFIG = resolve(configDir, "real.gemini.json");

  const runtime = await buildRuntime(undefined, { log: (m) => console.log(m), storage: new NodeSqliteStorage() });
  console.log(`[daemon] model = ${runtime.adapter.modelId}`);
  console.log(`[daemon] caps  = ${JSON.stringify(runtime.adapter.capabilities)}`);
  console.log(`[daemon] tools = ${runtime.registry.list().map((t) => `${t.name}[${t.tier}]`).join(", ")}\n`);

  const wss = startWsServer(runtime.deps, WS_PORT);
  console.log(`[transport] ws://127.0.0.1:${WS_PORT}\n`);

  const prompt = process.argv[2] ?? "Echo 'hello from Gemini' and report my system info.";
  console.log(`[user] ${prompt}\n`);
  const result = await ask(`ws://127.0.0.1:${WS_PORT}`, prompt);

  console.log("\n--- round-trip summary ---");
  console.log(`tool-result envelopes: ${result.toolResults.length}`);
  for (const tr of result.toolResults) console.log(`  • ${tr.toolCallId}: ok=${tr.ok} tier=${tr.tier} display=${tr.display.kind}`);
  console.log(`\nFINAL TEXT (real model):\n${result.finalText}`);

  await new Promise<void>((r) => wss.close(() => r()));
  await runtime.close();
  console.log("\n\x1b[32m✓ real-model round-trip complete.\x1b[0m");
}

const guard = setTimeout(() => { console.error("demo-gemini timed out after 90s."); process.exit(1); }, 90_000);
main().then(() => { clearTimeout(guard); process.exit(0); }).catch((e) => { clearTimeout(guard); console.error("\x1b[31mdemo-gemini FAILED:\x1b[0m", e); process.exit(1); });
