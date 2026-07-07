// Config loading. The config file is the single place model selection, sensors, fidelity,
// language, etc. live (§18.5). It is validated against the frozen config schema on load —
// a malformed config never reaches the adapter.
//
// Phase 5 (additive): a small USER-SETTINGS OVERLAY file — written by the settings star over
// the set-config channel — is deep-merged over the base config, then the merged result is
// validated against the SAME frozen schema. Settings therefore stay pure config (invariant #1):
// every toggle is a config key; nothing here branches on a value.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { homedir } from "node:os";
import { assertConfig, type ThurayaConfig } from "@thuraya/shared";

const here = dirname(fileURLToPath(import.meta.url));
/** Repo-root default: daemon/src -> daemon -> thuraya -> config/thuraya.config.json */
export const DEFAULT_CONFIG_PATH = resolve(here, "..", "..", "config", "thuraya.config.json");

/** Where the settings star persists user overrides (§Phase 5 settings-from-config). */
export const DEFAULT_SETTINGS_OVERLAY_PATH = join(homedir(), ".local/share/thuraya/settings.json");

/** Deep-merge b over a (objects merge recursively; arrays and scalars replace). */
export function deepMerge<T extends Record<string, unknown>>(a: T, b: Record<string, unknown>): T {
  const out: Record<string, unknown> = { ...a };
  for (const [k, v] of Object.entries(b)) {
    const cur = out[k];
    if (v && typeof v === "object" && !Array.isArray(v) && cur && typeof cur === "object" && !Array.isArray(cur)) {
      out[k] = deepMerge(cur as Record<string, unknown>, v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out as T;
}

export function loadSettingsOverlay(path: string = process.env.THURAYA_SETTINGS_PATH ?? DEFAULT_SETTINGS_OVERLAY_PATH): Record<string, unknown> {
  if (!existsSync(path)) return {};
  try {
    const raw = JSON.parse(readFileSync(path, "utf8"));
    return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/**
 * Persist a settings patch: deep-merge it into the overlay file, but only after the base
 * config + new overlay still validates against the frozen schema. Returns the merged overlay.
 * Throws (and writes nothing) when the patch would produce an invalid config.
 */
export function saveSettingsOverlay(
  patch: Record<string, unknown>,
  opts: { basePath?: string; overlayPath?: string } = {},
): Record<string, unknown> {
  const overlayPath = opts.overlayPath ?? process.env.THURAYA_SETTINGS_PATH ?? DEFAULT_SETTINGS_OVERLAY_PATH;
  const overlay = deepMerge(loadSettingsOverlay(overlayPath), patch);
  // Validate base+overlay against the frozen schema BEFORE persisting — a typo'd settings
  // write must never wedge the daemon's next boot.
  const basePath = opts.basePath ?? process.env.THURAYA_CONFIG ?? DEFAULT_CONFIG_PATH;
  const base = JSON.parse(readFileSync(basePath, "utf8")) as Record<string, unknown>;
  assertConfig(deepMerge(base, overlay));
  const dir = dirname(overlayPath);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(overlayPath, JSON.stringify(overlay, null, 2), "utf8");
  return overlay;
}

export function loadConfig(path?: string): ThurayaConfig {
  const file = path ?? process.env.THURAYA_CONFIG ?? DEFAULT_CONFIG_PATH;
  const raw = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  // The overlay applies to the DEFAULT production config only; a harness or demo that names an
  // explicit config gets it untouched (hermetic runs). THURAYA_SETTINGS_OVERLAY=1 forces it on
  // (the verify:p5 round trip), THURAYA_NO_SETTINGS_OVERLAY=1 forces it off.
  const isDefault = !path && !process.env.THURAYA_CONFIG;
  const overlayOn =
    process.env.THURAYA_NO_SETTINGS_OVERLAY === "1" ? false : isDefault || process.env.THURAYA_SETTINGS_OVERLAY === "1";
  const overlay = overlayOn ? loadSettingsOverlay() : {};
  return assertConfig<ThurayaConfig>(deepMerge(raw, overlay));
}

/** Absolute path to the Python sidecar directory (for launching MCP servers). */
export const SIDECAR_DIR = resolve(here, "..", "..", "sidecar");
