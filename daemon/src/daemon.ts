// Daemon assembly. Wires config -> adapter -> tool registry (Node echo + file + security
// tools + Python MCP servers) -> SECURITY ENGINE (the single choke point) -> orchestrator +
// session engine, all sharing one SQLite connection.
// Phase 2: adds the permission/security engine, audit log, snapshot+undo, sensor-privacy gate,
// and cost governor (§8, §9, §13.7). Every tool call now routes through the engine.
import { dirname, join, resolve as pathResolve } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import type { ThurayaConfig } from "@thuraya/shared";
import { loadConfig, SIDECAR_DIR } from "./config.ts";
import { buildAdapter, buildAdapterForModel } from "./model/providers.ts";
import { classifyTask, routeTask } from "./model/router.ts";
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
import { Scheduler, DEFAULT_JOBS_PATH } from "./schedule/scheduler.ts";
import { notifyDesktop, pushToPhone } from "./schedule/notify.ts";
import { createScheduleTools } from "./tools/schedule.ts";
import { terminalTools } from "./tools/terminal.ts";
import { createLearningTools } from "./tools/learning.ts";
import { RulesStore } from "./learning/rules.ts";
import { MemoryStore } from "./learning/memory.ts";
import type { OrchestratorDeps, TurnRouter } from "./orchestrator.ts";
import type { ModelAdapter } from "./model/types.ts";
import { StarEngine } from "./stars/engine.ts";
import { createStarTools } from "./tools/stars.ts";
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
  starEngine: StarEngine;
  deviceStore: DeviceStore;
  engine: SecurityEngine;
  scheduler: Scheduler;
  rulesStore: RulesStore;
  memoryStore: MemoryStore;
  db: DatabaseSync;
  deps: OrchestratorDeps;
  close(): Promise<void>;
}

export interface BuildRuntimeOpts {
  log?: (m: string) => void;
  withMcp?: boolean;
  dbPath?: string;
  /** Where the scheduler persists its jobs (§3.6). Defaults to the shared data dir. */
  jobsPath?: string;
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
  // Phase 14: developer terminal (PTY-substitute command sessions + output-visualization). The
  // §11.8 hard constraint lives atop terminal/session.ts: Thuraya never drives a CLI as an engine.
  for (const tool of terminalTools) registry.register(tool);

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

  // Phase 1: the star-lifecycle engine + the star tools — the model, not the user, lights the
  // stars. The tools are ordinary registry entries (validated, guarded, audited); the engine
  // turns their intent into validated StarEvents scoped to the turn's sky.
  const starEngine = new StarEngine({ db });
  for (const tool of createStarTools(starEngine)) registry.register(tool);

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

  // Phase 11: cron-backed scheduler (§3.6/§3.7). Fired jobs notify the desktop + push to phone.
  const scheduler = new Scheduler({
    path: opts.jobsPath ?? DEFAULT_JOBS_PATH,
    log,
    onFire: (fired) => {
      const { job } = fired;
      const body = job.label ? `${job.label}: ${job.action}` : job.action;
      void notifyDesktop({ title: "Thuraya", body }, log);
      pushToPhone({ title: "Thuraya", body: job.action, data: { jobId: job.id } }, log);
    },
  });
  scheduler.start();
  for (const tool of createScheduleTools(scheduler)) registry.register(tool);

  // Phase 15: adaptive efficiency — local learning over the audit log (suggest-only), memory,
  // and a user rules layer (§13.8/§13.9/§3.8). All local; nothing auto-applies.
  const rulesStore = new RulesStore();
  const memoryStore = new MemoryStore();
  for (const tool of createLearningTools({ readAuditEntries: () => audit.list(), rulesStore, memoryStore })) {
    registry.register(tool);
  }

  // Phase 1: per-task model routing, wired from config (§13.4). Near-free heuristics pick
  // among the USER'S configured models for each turn; the pinned/default adapter is reused
  // and other routed adapters are built once and cached. NEVER auto-escalates — a stronger
  // model is only ever a suggestion in the route result.
  const adapterCache = new Map<string, ModelAdapter>([[adapter.modelId, adapter]]);
  const route: TurnRouter = ({ text, hasImages }) => {
    const decision = routeTask(cfg, classifyTask(text, hasImages));
    let routed = adapterCache.get(decision.modelId);
    if (!routed) {
      try {
        routed = buildAdapterForModel(cfg, decision.modelId);
        adapterCache.set(decision.modelId, routed);
      } catch (err) {
        log(`[router] cannot build adapter for ${decision.modelId} (${(err as Error).message}); using default ${adapter.modelId}`);
        routed = adapter;
      }
    }
    return { adapter: routed, modelId: routed.modelId, reason: decision.reason, suggestion: decision.suggestion };
  };

  const deps: OrchestratorDeps = { adapter, registry, engine, stars: starEngine, session: skyEngine, route, log };
  return {
    config: cfg,
    adapter,
    registry,
    mcpHost,
    skyEngine,
    starEngine,
    deviceStore,
    engine,
    scheduler,
    rulesStore,
    memoryStore,
    db,
    deps,
    close: async () => {
      scheduler.stop();
      await mcpHost.close();
      try {
        db.close();
      } catch {
        /* already closed */
      }
    },
  };
}
