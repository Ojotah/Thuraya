import { buildRuntime } from "./daemon.ts";
import { loadConfig, saveSettingsOverlay, deepMerge } from "./config.ts";
import { ConnectionHub } from "./transport/connections.ts";
import { TransportConfirmer } from "./permission/transport-confirmer.ts";
import type { IDaemonTransport } from "./transport/types.ts";
import { DaemonService } from "./service.ts";
import type { IStorageEngine } from "./storage/types.ts";

export interface DaemonRuntime {
  start: () => Promise<void>;
  stop: () => Promise<void>;
  dispose: () => Promise<void>;
}

export interface DaemonRuntimeOpts {
  transport: IDaemonTransport;
  storage: IStorageEngine;
  log?: (m: string) => void;
}

export async function createDaemonRuntime(opts: DaemonRuntimeOpts): Promise<DaemonRuntime> {
  const config = loadConfig();
  const log = opts.log ?? ((m: string) => console.error(m));

  log(`[thuraya] initializing daemon runtime — model=${config.model.chat}`);

  const runtime = await buildRuntime(config, { log, withMcp: true, storage: opts.storage });
  const hub = new ConnectionHub();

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

  const applySettings = (patch: Record<string, unknown>) => {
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
    const lang = config.language as { primary: string; enabled: string[]; detect?: boolean };
    if (runtime.deps.language) {
      runtime.deps.language.primary = lang.primary;
      runtime.deps.language.enabled = lang.enabled;
      runtime.deps.language.detect = lang.detect !== false;
    }
    const inter = config.interaction as { outputStyle?: "balanced" | "concise" | "explanatory" | "formal" };
    runtime.deps.outputStyle = inter.outputStyle;
    return buildClientConfig();
  };

  const service = new DaemonService(opts.transport, runtime.deps, {
    hub,
    skyEngine: runtime.skyEngine,
    starEngine: runtime.starEngine,
    deviceStore: runtime.deviceStore,
    stt: runtime.stt,
    tts: runtime.tts,
    clientConfig: buildClientConfig() as { interaction: Record<string, unknown>; language: Record<string, unknown> },
    applySettings,
    log,
    // The Electron native transport assumes it's fully trusted, or bypasses auth
    // by using a predictable token if requested, but generally we turn auth off
    // for direct in-memory transport or handle it externally.
    requireAuth: false,
  });

  return {
    start: async () => {
      // Confirmer must be wired here so that it uses the active hub
      const confirmTimeoutMs = process.env.THURAYA_CONFIRM_TIMEOUT_MS ? Number(process.env.THURAYA_CONFIRM_TIMEOUT_MS) : undefined;
      runtime.engine.setConfirmer(new TransportConfirmer(hub, { log, timeoutMs: confirmTimeoutMs }));
      runtime.elicit.attachHub(hub, { timeoutMs: confirmTimeoutMs });

      log("[thuraya] starting daemon service...");
      service.start();
      const p = opts.transport.start();
      if (p instanceof Promise) await p;
    },
    stop: async () => {
      log("[thuraya] stopping daemon service...");
      service.stop();
      const p = opts.transport.stop();
      if (p instanceof Promise) await p;
    },
    dispose: async () => {
      log("[thuraya] disposing daemon runtime...");
      await runtime.close();
    }
  };
}
