// Config loading. The config file is the single place model selection, sensors, fidelity,
// language, etc. live (§18.5). It is validated against the frozen config schema on load —
// a malformed config never reaches the adapter.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { assertConfig, type ThurayaConfig } from "@thuraya/shared";

const here = dirname(fileURLToPath(import.meta.url));
/** Repo-root default: daemon/src -> daemon -> thuraya -> config/thuraya.config.json */
export const DEFAULT_CONFIG_PATH = resolve(here, "..", "..", "config", "thuraya.config.json");

export function loadConfig(path?: string): ThurayaConfig {
  const file = path ?? process.env.THURAYA_CONFIG ?? DEFAULT_CONFIG_PATH;
  const raw = JSON.parse(readFileSync(file, "utf8"));
  return assertConfig<ThurayaConfig>(raw);
}

/** Absolute path to the Python sidecar directory (for launching MCP servers). */
export const SIDECAR_DIR = resolve(here, "..", "..", "sidecar");
