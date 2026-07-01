// Daemon assembly. Wires config -> adapter -> tool registry (Node echo + file + security
// tools + Python MCP servers) -> SECURITY ENGINE (the single choke point) -> orchestrator +
// session engine, all sharing one SQLite connection.
// Phase 2: adds the permission/security engine, audit log, snapshot+undo, sensor-privacy gate,
// and cost governor (§8, §9, §13.7). Every tool call now routes through the engine.
import { dirname, join, resolve as pathResolve } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import type { ThurayaConfig } from "@thuraya/shared";
import { loadConfig, SIDECAR_DIR } from "./config.ts";
import { buildAdapter } from "./model/providers.ts";
import { McpHost } from "./mcp/client.ts";
import { ToolRegistry } from "./tools/registry.ts";
import { echoTool } from "./tools/echo.ts";
import { fileTools } from "./tools/files.ts";
import { securityTools } from "./tools/destructive.ts";
import { managePackageTool } from "./tools/package.ts";
import { processTools } from "./tools/process.ts";
import { windowTools } from "./tools/window.ts";
import { syntheticInputTool } from "./tools/input.ts";
import { webSearchTool } from "./tools/web.ts";
import type { OrchestratorDeps } from "./orchestrator.ts";
import type { ModelAdapter } from "./model/types.ts";
import { startWsServer } from "./transport/ws.ts";
import { SkyEngine } from "./session/engine.ts";
import { DeviceStore } from "./session/devices.ts";
import { openDb, DEFAULT_DB_PATH } from "./session/store.ts";
import { AuditLog } from "./permission/audit.ts";
import { SnapshotManager } from "./permission/snapshot.ts";
import { SensorGate } from "./permission/sensors.ts";
import { CostGovernor } from "./permission/cost.ts";
import { SecurityEngine } from "./permission/engine.ts";
import { denyByDefaultConfirmer, type Confirmer } from "./permission/confirm.ts";

export { startWsServer } from "./transport/ws.ts";

export interface Runtime {
  config: ThurayaConfig;
  adapter: ModelAdapter;
  registry: ToolRegistry;
  mcpHost: McpHost;
  skyEngine: SkyEngine;
  deviceStore: DeviceStore;
  engine: SecurityEngine;
  db: DatabaseSync;
  deps: OrchestratorDeps;
  close(): Promise<void>;
}

export interface BuildRuntimeOpts {
  log?: (m: string) => void;
  withMcp?: boolean;
  dbPath?: string;
  /** Injectable confirmation strategy (§4.3). Defaults to DENY BY DEFAULT (fail closed). */
  confirmer?: Confirmer;
}

/** Build the full daemon runtime: adapter + registry + security engine + orchestrator deps. */
export async function buildRuntime(config?: ThurayaConfig, opts: BuildRuntimeOpts = {}): Promise<Runtime> {
  const cfg = config ?? loadConfig();
  const log = opts.log ?? ((m: string) => console.error(m));
  const adapter = buildAdapter(cfg, "chat");

  const registry = new ToolRegistry();
  registry.register(echoTool);
  for (const tool of fileTools) registry.register(tool);
  for (const tool of securityTools) registry.register(tool);
  // Phase 3: app/process/package control + web-search fallback (§3.2, §12)
  registry.register(managePackageTool);
  for (const tool of processTools) registry.register(tool);
  for (const tool of windowTools) registry.register(tool);
  registry.register(syntheticInputTool);
  registry.register(webSearchTool);

  const mcpHost = new McpHost();
  if (opts.withMcp !== false) {
    const sysNames = await mcpHost.addServer(registry, {
      command: "uv",
      args: ["run", "thuraya-system-info"],
      cwd: SIDECAR_DIR,
      tier: "read",
    });
    log(`[mcp] system-info tools: ${sysNames.join(", ")}`);

    const fileNames = await mcpHost.addServer(registry, {
      command: "uv",
      args: ["run", "thuraya-file-tools"],
      cwd: SIDECAR_DIR,
      tier: "read",
    });
    log(`[mcp] file-tools: ${fileNames.join(", ")}`);
  }

  // One shared SQLite connection for the session engine + all security subsystems (§18.4).
  const dbPath = opts.dbPath ?? DEFAULT_DB_PATH;
  const db = openDb(dbPath);
  const skyEngine = new SkyEngine({ db });
  const deviceStore = new DeviceStore(db);

  const audit = new AuditLog(db);
  const snapshots = new SnapshotManager(db, join(dirname(pathResolve(dbPath)), "snapshots"));
  const sensors = new SensorGate(db, cfg);
  const cost = new CostGovernor(db, cfg.cost, log);

  const perms = cfg.permissions as {
    systemPassphraseEnv?: string;
    confirmConfidenceThreshold?: number;
    requirePassphraseForSystem?: boolean;
  };
  const passEnv = perms.systemPassphraseEnv ?? "THURAYA_SYSTEM_PASSPHRASE";
  const engine = new SecurityEngine({
    audit,
    snapshots,
    sensors,
    cost,
    confirmer: opts.confirmer ?? denyByDefaultConfirmer,
    systemPassphrase: process.env[passEnv],
    confidenceThreshold: perms.confirmConfidenceThreshold,
    log,
  });

  const deps: OrchestratorDeps = { adapter, registry, engine, log };
  return {
    config: cfg,
    adapter,
    registry,
    mcpHost,
    skyEngine,
    deviceStore,
    engine,
    db,
    deps,
    close: async () => {
      await mcpHost.close();
      try {
        db.close();
      } catch {
        /* already closed */
      }
    },
  };
}
