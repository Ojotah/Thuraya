// Package manager detection + backend adapters (§14, §3.2). Runtime detection — never assume.
// Each backend: search/info (read), install/remove (reversible for known packages).
// The manage_package tool wraps all backends; the orchestrator's auto-search flow (§12) handles
// "not found" → web_search → propose (never auto-install).
import { execFileSync, spawnSync } from "node:child_process";

export type PackageManagerName = "apt" | "flatpak" | "snap";

export interface PackageInfo {
  name: string;
  version?: string;
  description?: string;
  installed?: boolean;
  backend: PackageManagerName;
}

export interface InstallResult {
  ok: boolean;
  backend: PackageManagerName;
  package: string;
  note?: string;
  error?: string;
}

export interface RemoveResult {
  ok: boolean;
  backend: PackageManagerName;
  package: string;
  note?: string;
  error?: string;
}

export interface PackageBackend {
  readonly name: PackageManagerName;
  readonly available: boolean;
  /** Human-readable path/version of the backend binary. */
  readonly binaryPath: string;
  search(query: string): Promise<PackageInfo[]>;
  info(pkg: string): Promise<PackageInfo | null>;
  install(pkg: string): Promise<InstallResult>;
  remove(pkg: string): Promise<RemoveResult>;
}

// ── Detect which backends are present ────────────────────────────────────────

function which(cmd: string): string | null {
  try {
    const r = execFileSync("which", [cmd], { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
    return r.trim() || null;
  } catch {
    return null;
  }
}

// ── apt backend ───────────────────────────────────────────────────────────────

class AptBackend implements PackageBackend {
  readonly name: PackageManagerName = "apt";
  readonly available: boolean;
  readonly binaryPath: string;

  constructor() {
    const path = which("apt-cache") ?? which("apt");
    this.binaryPath = path ?? "";
    this.available = !!path;
  }

  async search(query: string): Promise<PackageInfo[]> {
    if (!this.available) return [];
    try {
      const out = execFileSync("apt-cache", ["search", "--", query], {
        encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], timeout: 10000,
      });
      return out
        .split("\n")
        .filter(Boolean)
        .slice(0, 20)
        .map((line) => {
          const [name, ...rest] = line.split(" - ");
          return { name: name.trim(), description: rest.join(" - ").trim(), backend: "apt" as PackageManagerName };
        });
    } catch {
      return [];
    }
  }

  async info(pkg: string): Promise<PackageInfo | null> {
    if (!this.available) return null;
    try {
      const out = execFileSync("apt-cache", ["show", "--", pkg], {
        encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], timeout: 10000,
      });
      const version = out.match(/^Version:\s*(.+)$/m)?.[1]?.trim();
      const desc = out.match(/^Description.*:\s*(.+)$/m)?.[1]?.trim();
      // Check if installed
      let installed = false;
      try {
        const dpkg = execFileSync("dpkg-query", ["-W", "-f=${Status}", "--", pkg], {
          encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], timeout: 5000,
        });
        installed = dpkg.includes("install ok installed");
      } catch { /* not installed */ }
      return { name: pkg, version, description: desc, installed, backend: "apt" };
    } catch {
      return null;
    }
  }

  async install(pkg: string): Promise<InstallResult> {
    if (!this.available) return { ok: false, backend: "apt", package: pkg, error: "apt not available" };
    // Package install requires privilege escalation (pkexec/sudo). We pass the command to pkexec
    // so only this one call is elevated, not the daemon (§14).
    try {
      const result = spawnSync("pkexec", ["apt-get", "install", "-y", "--", pkg], {
        encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 120000,
      });
      if (result.status === 0) {
        return { ok: true, backend: "apt", package: pkg };
      }
      return { ok: false, backend: "apt", package: pkg, error: result.stderr?.slice(0, 300) ?? "install failed" };
    } catch (e) {
      return { ok: false, backend: "apt", package: pkg, error: String(e) };
    }
  }

  async remove(pkg: string): Promise<RemoveResult> {
    if (!this.available) return { ok: false, backend: "apt", package: pkg, error: "apt not available" };
    try {
      const result = spawnSync("pkexec", ["apt-get", "remove", "-y", "--", pkg], {
        encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 120000,
      });
      if (result.status === 0) {
        return { ok: true, backend: "apt", package: pkg };
      }
      return { ok: false, backend: "apt", package: pkg, error: result.stderr?.slice(0, 300) ?? "remove failed" };
    } catch (e) {
      return { ok: false, backend: "apt", package: pkg, error: String(e) };
    }
  }
}

// ── flatpak backend ───────────────────────────────────────────────────────────

class FlatpakBackend implements PackageBackend {
  readonly name: PackageManagerName = "flatpak";
  readonly available: boolean;
  readonly binaryPath: string;

  constructor() {
    const p = which("flatpak");
    this.binaryPath = p ?? "";
    this.available = !!p;
  }

  async search(query: string): Promise<PackageInfo[]> {
    if (!this.available) return [];
    try {
      const out = execFileSync("flatpak", ["search", "--columns=name,description,application", "--", query], {
        encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], timeout: 20000,
      });
      return out
        .split("\n")
        .filter(Boolean)
        .slice(1) // skip header line if any
        .slice(0, 20)
        .map((line) => {
          const parts = line.split("\t");
          return { name: parts[0]?.trim() ?? line, description: parts[1]?.trim(), backend: "flatpak" as PackageManagerName };
        })
        .filter((p) => p.name);
    } catch {
      return [];
    }
  }

  async info(pkg: string): Promise<PackageInfo | null> {
    if (!this.available) return null;
    try {
      const out = execFileSync("flatpak", ["info", "--", pkg], {
        encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], timeout: 10000,
      });
      const version = out.match(/Version:\s*(.+)/)?.[1]?.trim();
      const desc = out.match(/Description:\s*(.+)/)?.[1]?.trim();
      return { name: pkg, version, description: desc, installed: true, backend: "flatpak" };
    } catch {
      return null;
    }
  }

  async install(pkg: string): Promise<InstallResult> {
    if (!this.available) return { ok: false, backend: "flatpak", package: pkg, error: "flatpak not available" };
    try {
      const result = spawnSync("flatpak", ["install", "-y", "--", pkg], {
        encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 180000,
      });
      if (result.status === 0) {
        return { ok: true, backend: "flatpak", package: pkg };
      }
      return { ok: false, backend: "flatpak", package: pkg, error: result.stderr?.slice(0, 300) ?? "install failed" };
    } catch (e) {
      return { ok: false, backend: "flatpak", package: pkg, error: String(e) };
    }
  }

  async remove(pkg: string): Promise<RemoveResult> {
    if (!this.available) return { ok: false, backend: "flatpak", package: pkg, error: "flatpak not available" };
    try {
      const result = spawnSync("flatpak", ["uninstall", "-y", "--", pkg], {
        encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 60000,
      });
      if (result.status === 0) {
        return { ok: true, backend: "flatpak", package: pkg };
      }
      return { ok: false, backend: "flatpak", package: pkg, error: result.stderr?.slice(0, 300) ?? "remove failed" };
    } catch (e) {
      return { ok: false, backend: "flatpak", package: pkg, error: String(e) };
    }
  }
}

// ── snap backend ──────────────────────────────────────────────────────────────

class SnapBackend implements PackageBackend {
  readonly name: PackageManagerName = "snap";
  readonly available: boolean;
  readonly binaryPath: string;

  constructor() {
    const p = which("snap");
    this.binaryPath = p ?? "";
    this.available = !!p;
  }

  async search(query: string): Promise<PackageInfo[]> {
    if (!this.available) return [];
    try {
      const out = execFileSync("snap", ["find", "--", query], {
        encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], timeout: 20000,
      });
      return out
        .split("\n")
        .filter(Boolean)
        .slice(1) // skip header
        .slice(0, 20)
        .map((line) => {
          const parts = line.split(/\s{2,}/);
          return { name: parts[0]?.trim() ?? "", version: parts[1]?.trim(), description: parts[3]?.trim(), backend: "snap" as PackageManagerName };
        })
        .filter((p) => p.name);
    } catch {
      return [];
    }
  }

  async info(pkg: string): Promise<PackageInfo | null> {
    if (!this.available) return null;
    try {
      const out = execFileSync("snap", ["info", "--", pkg], {
        encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], timeout: 10000,
      });
      const version = out.match(/installed:\s+(.+)/)?.[1]?.trim() ?? out.match(/version:\s+(.+)/)?.[1]?.trim();
      const desc = out.match(/summary:\s+(.+)/)?.[1]?.trim();
      const installed = out.includes("installed:");
      return { name: pkg, version, description: desc, installed, backend: "snap" };
    } catch {
      return null;
    }
  }

  async install(pkg: string): Promise<InstallResult> {
    if (!this.available) return { ok: false, backend: "snap", package: pkg, error: "snap not available" };
    try {
      const result = spawnSync("snap", ["install", "--", pkg], {
        encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 180000,
      });
      if (result.status === 0) {
        return { ok: true, backend: "snap", package: pkg };
      }
      return { ok: false, backend: "snap", package: pkg, error: result.stderr?.slice(0, 300) ?? "install failed" };
    } catch (e) {
      return { ok: false, backend: "snap", package: pkg, error: String(e) };
    }
  }

  async remove(pkg: string): Promise<RemoveResult> {
    if (!this.available) return { ok: false, backend: "snap", package: pkg, error: "snap not available" };
    try {
      const result = spawnSync("snap", ["remove", "--", pkg], {
        encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 60000,
      });
      if (result.status === 0) {
        return { ok: true, backend: "snap", package: pkg };
      }
      return { ok: false, backend: "snap", package: pkg, error: result.stderr?.slice(0, 300) ?? "remove failed" };
    } catch (e) {
      return { ok: false, backend: "snap", package: pkg, error: String(e) };
    }
  }
}

// ── Registry ─────────────────────────────────────────────────────────────────

let _backends: PackageBackend[] | null = null;

/** Detect and return available package backends (cached). */
export function getPackageBackends(): PackageBackend[] {
  if (_backends) return _backends;
  _backends = [new AptBackend(), new FlatpakBackend(), new SnapBackend()].filter((b) => b.available);
  return _backends;
}

/** Get a specific backend by name (null if not available). */
export function getBackend(name: PackageManagerName): PackageBackend | null {
  return getPackageBackends().find((b) => b.name === name) ?? null;
}

/** Reset for testing. */
export function resetBackends(): void {
  _backends = null;
}

/** Search all available backends and aggregate results. */
export async function searchAll(query: string): Promise<{ results: PackageInfo[]; backendsSearched: PackageManagerName[] }> {
  const backends = getPackageBackends();
  const backendsSearched: PackageManagerName[] = [];
  const all: PackageInfo[] = [];
  await Promise.all(
    backends.map(async (b) => {
      const r = await b.search(query);
      if (r.length > 0) all.push(...r);
      backendsSearched.push(b.name);
    }),
  );
  return { results: all, backendsSearched };
}
