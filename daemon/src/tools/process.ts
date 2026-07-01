// Process and application control tools (§3.2).
// list_processes (read), launch_app (reversible), close_app (reversible), kill_process (destructive).
// All route through the SecurityEngine choke point; tier is declared here, enforced by the engine.
import { execFileSync, spawn, spawnSync } from "node:child_process";
import type { Tool } from "./registry.ts";

// ── list_processes (read) ────────────────────────────────────────────────────

export const listProcessesTool: Tool = {
  name: "list_processes",
  description:
    "List running processes. Returns a structured list with PID, name, CPU%, and memory. " +
    "Optionally filter by name. Read-only — does not modify anything.",
  parameters: {
    type: "object",
    additionalProperties: false,
    properties: {
      filter: {
        type: "string",
        description: "Optional name substring to filter by (case-insensitive).",
      },
      limit: {
        type: "number",
        description: "Maximum number of results (default 50).",
      },
    },
  },
  tier: "read",
  async execute(args: unknown) {
    const { filter, limit = 50 } = (args ?? {}) as { filter?: string; limit?: number };
    try {
      const out = execFileSync("ps", ["axo", "pid,comm,pcpu,pmem,stat,args", "--sort=-pcpu"], {
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
        timeout: 5000,
      });
      const lines = out.split("\n").slice(1).filter(Boolean);
      const processes = lines.map((line) => {
        const parts = line.trim().split(/\s+/);
        return {
          pid: Number(parts[0]),
          name: parts[1] ?? "",
          cpu_pct: Number(parts[2]),
          mem_pct: Number(parts[3]),
          stat: parts[4] ?? "",
          command: parts.slice(5).join(" ").slice(0, 120),
        };
      });
      const filtered = filter
        ? processes.filter(
            (p) =>
              p.name.toLowerCase().includes(filter.toLowerCase()) ||
              p.command.toLowerCase().includes(filter.toLowerCase()),
          )
        : processes;
      return { ok: true, processes: filtered.slice(0, limit), total: filtered.length };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  },
};

// ── launch_app (reversible) ──────────────────────────────────────────────────

export const launchAppTool: Tool = {
  name: "launch_app",
  description:
    "Launch an application by its desktop app name, binary name, or command. " +
    "Uses xdg-open for files/URIs; otherwise spawns the binary directly. " +
    "Reversible — the launched process can be closed.",
  parameters: {
    type: "object",
    required: ["app"],
    additionalProperties: false,
    properties: {
      app: {
        type: "string",
        description: "Application name (e.g. 'firefox'), binary path, or a file/URI to open.",
      },
      args: {
        type: "array",
        items: { type: "string" },
        description: "Optional arguments to pass to the application.",
      },
    },
  },
  tier: "reversible",
  confirmSummary(args: unknown): string {
    const { app, args: appArgs = [] } = args as { app: string; args?: string[] };
    return `Launch application: ${app}${appArgs.length > 0 ? " " + appArgs.join(" ") : ""}`;
  },
  async execute(args: unknown) {
    const { app, args: appArgs = [] } = args as { app: string; args?: string[] };
    try {
      // Use xdg-open for file/URI (will launch the default handler), otherwise launch directly.
      const isFileOrUri = app.startsWith("/") || app.startsWith("~") || /^[a-z]+:\/\//i.test(app);
      const [cmd, ...rest] = isFileOrUri ? ["xdg-open", app, ...appArgs] : [app, ...appArgs];
      const child = spawn(cmd, rest, {
        detached: true,
        stdio: "ignore",
        env: { ...process.env },
      });
      child.unref();
      return { ok: true, launched: app, pid: child.pid ?? null };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  },
};

// ── close_app (reversible — SIGTERM) ─────────────────────────────────────────

export const closeAppTool: Tool = {
  name: "close_app",
  description:
    "Gracefully close an application by process name or PID (sends SIGTERM, which lets the " +
    "process clean up). Reversible tier: the app can be relaunched. " +
    "Use kill_process for force-kill (destructive).",
  parameters: {
    type: "object",
    additionalProperties: false,
    properties: {
      name: {
        type: "string",
        description: "Process name to close (closes ALL matching processes).",
      },
      pid: {
        type: "number",
        description: "Specific PID to close.",
      },
    },
  },
  tier: "reversible",
  confirmSummary(args: unknown): string {
    const { name, pid } = args as { name?: string; pid?: number };
    return `Close application: ${name ? `name="${name}"` : `PID ${pid}`} (SIGTERM — graceful shutdown)`;
  },
  async execute(args: unknown) {
    const { name, pid } = args as { name?: string; pid?: number };
    if (!name && !pid) return { ok: false, error: "Provide either name or pid" };
    try {
      if (pid) {
        process.kill(pid, "SIGTERM");
        return { ok: true, signal: "SIGTERM", pid };
      }
      // Kill by name via pkill
      const r = spawnSync("pkill", ["-SIGTERM", "-x", name!], {
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
        timeout: 5000,
      });
      // pkill exits 0 if ≥1 process matched; 1 if none; 2 on error.
      if (r.status === 0) {
        return { ok: true, signal: "SIGTERM", name };
      } else if (r.status === 1) {
        return { ok: false, error: `No process found matching name "${name}"` };
      }
      return { ok: false, error: r.stderr?.trim() ?? "pkill error" };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  },
};

// ── kill_process (destructive — SIGKILL) ─────────────────────────────────────

export const killProcessTool: Tool = {
  name: "kill_process",
  description:
    "Force-kill a process by PID or name (sends SIGKILL — immediate, no cleanup). " +
    "DESTRUCTIVE: the process cannot save its state before dying. " +
    "Use close_app for a graceful shutdown instead.",
  parameters: {
    type: "object",
    additionalProperties: false,
    properties: {
      name: {
        type: "string",
        description: "Process name to force-kill.",
      },
      pid: {
        type: "number",
        description: "Specific PID to force-kill.",
      },
    },
  },
  tier: "destructive",
  confirmSummary(args: unknown): string {
    const { name, pid } = args as { name?: string; pid?: number };
    return (
      `FORCE-KILL (SIGKILL): ${name ? `name="${name}"` : `PID ${pid}`} — ` +
      `the process will die immediately without saving state. Use close_app for graceful shutdown.`
    );
  },
  async execute(args: unknown) {
    const { name, pid } = args as { name?: string; pid?: number };
    if (!name && !pid) return { ok: false, error: "Provide either name or pid" };
    try {
      if (pid) {
        process.kill(pid, "SIGKILL");
        return { ok: true, signal: "SIGKILL", pid };
      }
      const r = spawnSync("pkill", ["-SIGKILL", "-x", name!], {
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
        timeout: 5000,
      });
      if (r.status === 0) return { ok: true, signal: "SIGKILL", name };
      if (r.status === 1) return { ok: false, error: `No process found matching "${name}"` };
      return { ok: false, error: r.stderr?.trim() ?? "pkill error" };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  },
};

export const processTools: Tool[] = [listProcessesTool, launchAppTool, closeAppTool, killProcessTool];
