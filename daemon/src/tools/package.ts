// manage_package tool (§3.2, §12). ONE tool wrapping apt/flatpak/snap with runtime backend
// detection (§14). Search/info = read tier; install/remove = reversible (known package).
// When a package is NOT found in any backend, the tool says so explicitly so the orchestrator
// can (per §12) automatically call web_search without asking permission — the auto-resolve flow
// is a MODEL/ORCHESTRATOR behavior, not a tool behavior.
// Third-party installs (PPAs, downloaded scripts) are destructive and use the fetch_install_script
// + run_install_script gate that P2 already built — never curl|bash blind.
import type { Tool } from "./registry.ts";
import { getPackageBackends, getBackend, searchAll } from "../system/package-manager.ts";
import type { PackageManagerName } from "../system/package-manager.ts";

export const managePackageTool: Tool = {
  name: "manage_package",
  description:
    "Install, remove, search for, or query software packages. Automatically selects the best available " +
    "backend (apt, flatpak, snap) at runtime — you do not need to know which. " +
    "Actions: 'search' (read-only query across all backends), 'info' (details about a specific package), " +
    "'install' (reversible — requires confirm), 'remove' (reversible — requires confirm). " +
    "When a package is not found by any backend, trigger web_search to find the official source (§12).",
  parameters: {
    type: "object",
    required: ["action", "package"],
    additionalProperties: false,
    properties: {
      action: {
        type: "string",
        enum: ["search", "info", "install", "remove"],
        description: "Operation to perform.",
      },
      package: {
        type: "string",
        description: "Package name or search query.",
      },
      backend: {
        type: "string",
        enum: ["apt", "flatpak", "snap", "auto"],
        description: "Preferred backend. 'auto' (default) tries all available ones.",
      },
    },
  },

  // Static tier covers search/info (read). install/remove are raised by resolveTier.
  tier: "read",

  resolveTier(args: unknown) {
    const { action } = args as { action: string };
    if (action === "install" || action === "remove") return "reversible";
    return "read";
  },

  confirmSummary(args: unknown): string {
    const { action, package: pkg, backend = "auto" } = args as { action: string; package: string; backend?: string };
    if (action === "install") {
      return `Install package "${pkg}" via ${backend === "auto" ? "auto-detected backend (apt/flatpak/snap)" : backend}. This is reversible (can be uninstalled). Confirm?`;
    }
    if (action === "remove") {
      return `Remove package "${pkg}" via ${backend === "auto" ? "auto-detected backend" : backend}. Confirm?`;
    }
    return `manage_package ${action} "${pkg}"`;
  },

  async execute(args: unknown) {
    const { action, package: pkg, backend = "auto" } = args as {
      action: string;
      package: string;
      backend?: string;
    };

    const available = getPackageBackends();
    const detected = available.map((b) => b.name);

    if (available.length === 0) {
      return { ok: false, error: "No package managers detected (apt/flatpak/snap not found)", backends_available: [] };
    }

    if (action === "search") {
      if (backend !== "auto") {
        const b = getBackend(backend as PackageManagerName);
        if (!b) return { ok: false, error: `Backend "${backend}" not available`, backends_available: detected };
        const results = await b.search(pkg);
        return { ok: true, backend, results, count: results.length, backends_available: detected };
      }
      const { results, backendsSearched } = await searchAll(pkg);
      const notFound = results.length === 0;
      return {
        ok: true,
        results,
        count: results.length,
        backends_searched: backendsSearched,
        backends_available: detected,
        not_found: notFound,
        // Signal to the orchestrator to trigger web_search (§12) — see tool description.
        suggestion: notFound
          ? `Package "${pkg}" not found in any available backend (${backendsSearched.join(", ")}). Use web_search to find the official source.`
          : undefined,
      };
    }

    if (action === "info") {
      const targets = backend === "auto" ? available : [getBackend(backend as PackageManagerName)].filter(Boolean);
      for (const b of targets) {
        if (!b) continue;
        const info = await b.info(pkg);
        if (info) return { ok: true, ...info, backends_available: detected };
      }
      return {
        ok: false,
        error: `Package "${pkg}" not found`,
        backends_available: detected,
        not_found: true,
        suggestion: `Package "${pkg}" not found in any available backend. Use web_search to find the official source (§12).`,
      };
    }

    if (action === "install") {
      // Try the preferred backend, then fall back.
      const targets =
        backend !== "auto"
          ? [getBackend(backend as PackageManagerName)].filter(Boolean)
          : available;
      for (const b of targets) {
        if (!b) continue;
        // First check the package exists in this backend
        const info = await b.info(pkg);
        if (!info && backend === "auto") continue; // try next backend
        const result = await b.install(pkg);
        return { ...result, backends_available: detected };
      }
      return {
        ok: false,
        error: `Package "${pkg}" not found in any available backend`,
        backends_available: detected,
        not_found: true,
        suggestion: `Package "${pkg}" not found. Use web_search to find the official source, then use fetch_install_script + run_install_script for third-party installs (§12).`,
      };
    }

    if (action === "remove") {
      const targets =
        backend !== "auto"
          ? [getBackend(backend as PackageManagerName)].filter(Boolean)
          : available;
      for (const b of targets) {
        if (!b) continue;
        const info = await b.info(pkg);
        if (!info) continue; // not installed via this backend
        const result = await b.remove(pkg);
        return { ...result, backends_available: detected };
      }
      return {
        ok: false,
        error: `Package "${pkg}" not found as installed in any backend`,
        backends_available: detected,
      };
    }

    return { ok: false, error: `Unknown action: ${action}` };
  },
};
