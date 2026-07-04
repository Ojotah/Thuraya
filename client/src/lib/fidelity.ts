// Fidelity tier auto-detection (§15.2). Static signals only for P4 — CPU/RAM/device-class +
// prefers-reduced-motion. Dynamic downshift (live FPS/battery/thermals) is a P5/P6 concern,
// once there's an actual render loop to measure.
import type { DeviceClass } from "./device.ts";

export type FidelityTier = "low" | "medium" | "high" | "ultra";
export type FidelityMode = "auto" | FidelityTier;

export function detectFidelityTier(deviceClass: DeviceClass): FidelityTier {
  const cores = typeof navigator !== "undefined" ? (navigator.hardwareConcurrency ?? 4) : 4;
  const mem = typeof navigator !== "undefined" ? ((navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4) : 4;
  const reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reducedMotion) return "low";

  if (deviceClass === "mobile") {
    return cores >= 8 && mem >= 6 ? "medium" : "low";
  }
  if (cores >= 16 && mem >= 16) return "ultra";
  if (cores >= 8 && mem >= 8) return "high";
  if (cores >= 4 && mem >= 4) return "medium";
  return "low";
}

const STORAGE_KEY = "thuraya.fidelityMode";

export function loadFidelityMode(): FidelityMode {
  const stored = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
  if (stored === "auto" || stored === "low" || stored === "medium" || stored === "high" || stored === "ultra") return stored;
  return "auto";
}

export function saveFidelityMode(mode: FidelityMode): void {
  window.localStorage.setItem(STORAGE_KEY, mode);
}

/** The tier actually applied: the pinned mode, or the detected tier when mode is "auto". */
export function resolveFidelityTier(mode: FidelityMode, deviceClass: DeviceClass): FidelityTier {
  return mode === "auto" ? detectFidelityTier(deviceClass) : mode;
}

/**
 * Apply a resolved tier to the document so CSS can vary by `[data-fidelity="…"]` (§15.2).
 * The single read point for every fidelity-reactive style in the client.
 */
export function applyFidelity(tier: FidelityTier): void {
  if (typeof document !== "undefined") document.documentElement.dataset.fidelity = tier;
}

export const FIDELITY_TIERS: FidelityTier[] = ["low", "medium", "high", "ultra"];
export const FIDELITY_MODES: FidelityMode[] = ["auto", "low", "medium", "high", "ultra"];
