// Manual/browser-testing entry point for the Phase 4 daemon: runs the offline mock provider
// (no API key needed) + a fixed dev pairing token, then boots the real main.ts (real P4
// transport, real SecurityEngine, real TransportConfirmer). For automated proof see
// scripts/verify-f4.ts; this is for driving the Next.js client in an actual browser.
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { startMockProvider } from "./mock-provider.ts";

const here = dirname(fileURLToPath(import.meta.url));
process.env.THURAYA_CONFIG = process.env.THURAYA_CONFIG ?? resolve(here, "..", "config", "demo.provider-a.json");
process.env.THURAYA_PORT = process.env.THURAYA_PORT ?? "8888";
process.env.THURAYA_TRANSPORT_TOKEN = process.env.THURAYA_TRANSPORT_TOKEN ?? "dev-pairing-token";
// A human clicking through the UI is much slower than an automated test — give confirmations
// room to breathe here. scripts/verify-f4.ts uses the real (short) default.
process.env.THURAYA_CONFIRM_TIMEOUT_MS = process.env.THURAYA_CONFIRM_TIMEOUT_MS ?? "600000";

await startMockProvider({ port: 8801 });
console.error(`[dev] mock alpha-chat provider up on :8801; pairing token = "${process.env.THURAYA_TRANSPORT_TOKEN}"`);

await import("../daemon/src/main.ts");
