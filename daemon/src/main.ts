// Production entry point for the Thuraya daemon. Loads config, wires the runtime, resolves
// the private-tunnel bind (§10), starts the session-aware WebSocket server (§17.1 P4), and
// wires the REAL transport-backed confirmer (replacing denyByDefaultConfirmer). Runs until
// SIGTERM/SIGINT (suitable for systemd --user).
import { randomBytes } from "node:crypto";
import { buildRuntime, startWsServer } from "./daemon.ts";
import { loadConfig, saveSettingsOverlay, deepMerge } from "./config.ts";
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

  // Phase 4/5: the hello snapshot now carries everything the client's real surfaces need —
  // models registry + capabilities (model picker), cost config (budget board), widgets config
  // (ambient data sources), fidelity/sensors (settings) — all read-only VIEW of config; writes
  // go through set-config below. Live state is mutated in place so running components see it.
  const buildClientConfig = (): Record<string, unknown> => ({
    interaction: config.interaction as unknown as Record<string, unknown>,
    language: config.language as unknown as Record<string, unknown>,
    fidelity: config.fidelity as unknown as Record<string, unknown>,
    sensors: config.sensors as unknown as Record<string, unknown>,
    cost: (config.cost ?? {}) as unknown as Record<string, unknown>,
    widgets: (config.widgets ?? {}) as unknown as Record<string, unknown>,
    models: (config.models ?? {}) as unknown as Record<string, unknown>,
    capabilities: (config.capabilities ?? {}) as unknown as Record<string, unknown>,
    defaultModel: runtime.adapter.modelId,
  });

  const hub = new ConnectionHub();
  const wss = startWsServer(runtime.deps, PORT, resolved.host, {
    hub,
    skyEngine: runtime.skyEngine,
    starEngine: runtime.starEngine,
    deviceStore: runtime.deviceStore,
    stt: runtime.stt,
    tts: runtime.tts,
    clientConfig: buildClientConfig() as { interaction: Record<string, unknown>; language: Record<string, unknown> },
    requireAuth,
    authToken,
    // Phase 5: the settings star's write path. The patch is schema-validated + persisted to the
    // user overlay, then hot-applied in place to the live config so language/interaction/fidelity
    // changes take effect without a restart (model/provider changes need the next boot).
    applySettings: (patch) => {
      saveSettingsOverlay(patch);
      for (const key of ["interaction", "language", "fidelity", "sensors", "cost", "widgets"] as const) {
        if (patch[key] && typeof patch[key] === "object") {
          (config as unknown as Record<string, unknown>)[key] = deepMerge(
            ((config as unknown as Record<string, unknown>)[key] ?? {}) as Record<string, unknown>,
            patch[key] as Record<string, unknown>,
          );
        }
      }
      if (patch.model && typeof patch.model === "object") {
        (config as unknown as Record<string, unknown>).model = deepMerge(
          (config as unknown as Record<string, unknown>).model as Record<string, unknown>,
          patch.model as Record<string, unknown>,
        );
      }
      // The orchestrator's live language policy follows immediately (reply language + direction).
      const lang = config.language as { primary: string; enabled: string[]; detect?: boolean };
      if (runtime.deps.language) {
        runtime.deps.language.primary = lang.primary;
        runtime.deps.language.enabled = lang.enabled;
        runtime.deps.language.detect = lang.detect !== false;
      }
      const inter = config.interaction as { outputStyle?: "balanced" | "concise" | "explanatory" | "formal" };
      runtime.deps.outputStyle = inter.outputStyle;
      return buildClientConfig();
    },
    log: (m) => console.error(m),
  });
  console.error(`[thuraya] listening on ws://${resolved.host}:${PORT} (auth ${requireAuth ? "REQUIRED" : "disabled"})`);

  // Replace the deny-by-default confirmer (§P2) with the real transport round trip (§4.3, §8).
  const confirmTimeoutMs = process.env.THURAYA_CONFIRM_TIMEOUT_MS ? Number(process.env.THURAYA_CONFIRM_TIMEOUT_MS) : undefined;
  runtime.engine.setConfirmer(new TransportConfirmer(hub, { log: (m) => console.error(m), timeoutMs: confirmTimeoutMs }));
  console.error("[thuraya] real confirmer wired: destructive/system actions now round-trip to a connected client");

  // Phase 2: attach the elicitation round trip (the model's clarifying questions) to the
  // same hub — fail-closed until now, live from here on.
  runtime.elicit.attachHub(hub, { timeoutMs: confirmTimeoutMs });
  console.error("[thuraya] elicitation wired: ambiguous requests round-trip one clarifying question before a star opens");
  console.error(`[thuraya] voice engines: stt=${runtime.stt.mode} tts=${runtime.tts.mode} (config-only)`);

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
