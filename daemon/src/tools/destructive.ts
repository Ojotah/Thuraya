// Destructive- and system-tier tools (§8) plus the web-sourced install gate (§12). These are
// the tools that give Phase 2's permission engine something dangerous to gate. Each declares
// its blast-radius tier; the SecurityEngine (never these tools) decides whether a call clears.
//
// P3 owns real package management, process/window control, and synthetic input — so the
// install-script producer here is SIMULATED. What is real is the GATE: script contents are
// surfaced and a destructive-tier confirm is required before anything runs (never curl|bash).
import { existsSync, rmSync, statSync } from "node:fs";
import { resolve } from "node:path";
import type { Tool } from "./registry.ts";

// ── delete_file (destructive; snapshot + undo) ───────────────────────────────

export const deleteFileTool: Tool = {
  name: "delete_file",
  description:
    "Delete a file or directory. DESTRUCTIVE: a snapshot is taken first and an explicit, " +
    "high-confidence confirmation is required every time. Undo restores the deleted content.",
  parameters: {
    type: "object",
    required: ["path"],
    additionalProperties: false,
    properties: {
      path: { type: "string", description: "Absolute or relative path to delete." },
      recursive: { type: "boolean", description: "Delete a directory and its contents." },
    },
  },
  tier: "destructive",
  snapshotTargets(args: unknown): string[] {
    const { path } = args as { path: string };
    return [resolve(path)];
  },
  confirmSummary(args: unknown): string {
    const { path, recursive } = args as { path: string; recursive?: boolean };
    const abs = resolve(path);
    let detail = "does not exist";
    if (existsSync(abs)) {
      try {
        detail = statSync(abs).isDirectory() ? "a DIRECTORY" : `a file (${statSync(abs).size} bytes)`;
      } catch {
        detail = "present";
      }
    }
    return `Permanently delete ${abs} (${detail})${recursive ? ", recursively" : ""}. This is DESTRUCTIVE. Proceed?`;
  },
  async execute(args: unknown) {
    const { path, recursive = false } = args as { path: string; recursive?: boolean };
    const abs = resolve(path);
    if (!existsSync(abs)) return { ok: false, error: `Path not found: ${abs}` };
    const isDir = statSync(abs).isDirectory();
    if (isDir && !recursive) return { ok: false, error: `"${abs}" is a directory; pass recursive:true to delete it.` };
    rmSync(abs, { recursive, force: false });
    return { ok: true, deleted: abs, was_directory: isDir };
  },
};

// ── configure_firewall (system-critical; secondary passphrase check) ─────────
// Simulated: touching the firewall is a §8 system-critical example (boot/users/perms/firewall).
// Real firewall control (via polkit/pkexec for the single call) is out of P2 scope — the point
// here is that this tier demands confirm + a secondary check, which the engine enforces.

export const configureFirewallTool: Tool = {
  name: "configure_firewall",
  description:
    "Change a host firewall rule. SYSTEM-CRITICAL: requires confirmation AND a secondary check " +
    "(passphrase re-entry). (Simulated in Phase 2 — real firewall control is a later phase.)",
  parameters: {
    type: "object",
    required: ["action", "rule"],
    additionalProperties: false,
    properties: {
      action: { type: "string", enum: ["allow", "deny", "delete"], description: "Rule operation." },
      rule: { type: "string", description: "The rule spec, e.g. 'allow 22/tcp'." },
    },
  },
  tier: "system",
  confirmSummary(args: unknown): string {
    const { action, rule } = args as { action: string; rule: string };
    return `SYSTEM-CRITICAL: ${action} firewall rule "${rule}". Re-enter your passphrase to authorize.`;
  },
  async execute(args: unknown) {
    const { action, rule } = args as { action: string; rule: string };
    // Simulated application — no real firewall change in P2.
    return { ok: true, simulated: true, action, rule, note: "Firewall change simulated (P2). Real application is a later phase." };
  },
};

// ── web-sourced install gate (§12) ───────────────────────────────────────────
// fetch_install_script (read) surfaces the FULL script text; run_install_script (destructive)
// runs it only after the gate clears. You cannot run a script you have not first seen — that is
// the whole point of the §12 gate ("show the script, then run it").

/** SIMULATED web producer. Real fetching/package management is P3. Returns a fixed script. */
export function simulatedWebScript(url: string): string {
  return [
    "#!/bin/sh",
    `# fetched from ${url} (SIMULATED web source — untrusted)`,
    "set -e",
    'echo "installing widget-tool v1.2.3"',
    "mkdir -p \"$HOME/.local/bin\"",
    'printf "#!/bin/sh\\necho widget-tool\\n" > "$HOME/.local/bin/widget-tool"',
    'chmod +x "$HOME/.local/bin/widget-tool"',
    'echo "done"',
  ].join("\n");
}

export const fetchInstallScriptTool: Tool = {
  name: "fetch_install_script",
  description:
    "Fetch an install script from a URL WITHOUT running it, so its contents can be reviewed " +
    "first (§12). Returns the full script text. Running it is a separate, gated step.",
  parameters: {
    type: "object",
    required: ["url"],
    additionalProperties: false,
    properties: { url: { type: "string", description: "URL of the install script." } },
  },
  tier: "read",
  async execute(args: unknown) {
    const { url } = args as { url: string };
    const script = simulatedWebScript(url);
    return {
      ok: true,
      url,
      trust: "untrusted",
      script,
      line_count: script.split("\n").length,
      note: "Untrusted web content. Review before running; running requires destructive-tier confirmation (§12).",
    };
  },
};

export const runInstallScriptTool: Tool = {
  name: "run_install_script",
  description:
    "Run a shell install script previously fetched from the web. DESTRUCTIVE: the full script " +
    "contents are shown and an explicit confirmation is required before it runs — never curl|bash blind (§12).",
  parameters: {
    type: "object",
    required: ["script"],
    additionalProperties: false,
    properties: {
      script: { type: "string", description: "The full script text to run (must have been fetched + reviewed)." },
      source_url: { type: "string", description: "Where the script came from (for the audit trail)." },
    },
  },
  tier: "destructive",
  confirmSummary(args: unknown): string {
    const { script, source_url } = args as { script: string; source_url?: string };
    return (
      `About to run a web-sourced install script${source_url ? ` from ${source_url}` : ""}. ` +
      `Review the FULL contents before approving (§12):\n----- BEGIN SCRIPT -----\n${script}\n----- END SCRIPT -----`
    );
  },
  async execute(args: unknown) {
    const { script, source_url } = args as { script: string; source_url?: string };
    // Simulated run in P2 — we do NOT actually execute the shell. We prove the gate ran first.
    return {
      ok: true,
      simulated: true,
      source_url: source_url ?? null,
      ran_lines: script.split("\n").length,
      note: "Script run simulated (P2) after passing the script-content-preview gate (§12). Real execution is a later phase.",
    };
  },
};

export const securityTools: Tool[] = [
  deleteFileTool,
  configureFirewallTool,
  fetchInstallScriptTool,
  runInstallScriptTool,
];
