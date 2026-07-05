// Provider resolution from config (§18.5 / §13). Given the config and a role ("chat" or
// "vision"), construct a ModelAdapter. The only branch here is on the generic provider
// *kind* (two integration strategies the SDK offers) — never on the model name. Adding a
// provider or swapping models is a config edit, not a code change.
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { LanguageModel } from "ai";
import type { ThurayaConfig } from "@thuraya/shared";
import { VercelModelAdapter } from "./adapter.ts";
import type { ModelAdapter, ModelCapabilities } from "./types.ts";

const DEFAULT_CAPS: ModelCapabilities = { vision: false, streaming: false, toolReliability: "medium", costPerToken: 0, latencyClass: "medium", contextSize: 32000 };

export type ModelRole = "chat" | "vision" | "local";

/** Resolve the "provider/model" id string for a role, following the "same" indirection. */
export function resolveModelId(config: ThurayaConfig, role: ModelRole): string {
  const raw = config.model[role];
  if (raw === "same") return config.model.chat;
  return raw;
}

function splitId(fullId: string): { providerId: string; modelId: string } {
  const idx = fullId.indexOf("/");
  if (idx < 0) throw new Error(`Malformed model id "${fullId}" — expected "provider/model".`);
  return { providerId: fullId.slice(0, idx), modelId: fullId.slice(idx + 1) };
}

function capsFor(config: ThurayaConfig, fullId: string): ModelCapabilities {
  const c = config.capabilities?.[fullId];
  return { ...DEFAULT_CAPS, ...(c ?? {}) };
}

function buildModel(config: ThurayaConfig, providerId: string, modelId: string): LanguageModel {
  const p = config.providers?.[providerId];
  if (!p) throw new Error(`Unknown provider "${providerId}" — not declared in config.providers.`);
  const apiKey = p.apiKeyEnv ? process.env[p.apiKeyEnv] : undefined;

  switch (p.kind) {
    case "anthropic": {
      const provider = createAnthropic({ apiKey });
      return provider(modelId);
    }
    case "openai-compatible": {
      if (!p.baseURL) throw new Error(`Provider "${providerId}" (openai-compatible) requires a baseURL.`);
      const provider = createOpenAICompatible({
        name: p.name ?? providerId,
        baseURL: p.baseURL,
        // Local/mock endpoints need no key; the SDK still wants a string.
        apiKey: apiKey ?? "not-needed",
      });
      return provider(modelId);
    }
    default: {
      const _exhaustive: never = p.kind;
      throw new Error(`Unsupported provider kind: ${String(_exhaustive)}`);
    }
  }
}

/** Build a ModelAdapter for the given role, entirely from config. */
export function buildAdapter(config: ThurayaConfig, role: ModelRole = "chat"): ModelAdapter {
  const fullId = resolveModelId(config, role);
  return buildAdapterForModel(config, fullId);
}

/**
 * Build a ModelAdapter for a specific "provider/model" id from the config's provider registry
 * (Phase 1 router wiring: the router picks among the USER'S configured models; this turns its
 * choice into an adapter — still zero code branches on any model name).
 */
export function buildAdapterForModel(config: ThurayaConfig, fullId: string): ModelAdapter {
  const { providerId, modelId } = splitId(fullId);
  const model = buildModel(config, providerId, modelId);
  return new VercelModelAdapter(fullId, capsFor(config, fullId), model);
}

/** Report capability flags for every model the config knows about (§13.2 reporting). */
export function reportCapabilities(config: ThurayaConfig): Record<string, ModelCapabilities> {
  const out: Record<string, ModelCapabilities> = {};
  for (const id of Object.keys(config.capabilities ?? {})) out[id] = capsFor(config, id);
  return out;
}
