import type { Tool, ToolContext } from "./registry.ts";
import type { ThurayaConfig } from "@thuraya/shared";

function skyOf(ctx: ToolContext | undefined): string {
  const skyId = ctx?.skyId ?? null;
  if (!skyId) {
    throw new Error("This turn has no sky; model tools are only available inside a sky session.");
  }
  return skyId;
}

export function createModelPickerTools(config: ThurayaConfig, setPinnedModel: (skyId: string, modelId: string | null) => void): Tool[] {
  const listModels: Tool = {
    name: "list_models",
    description: "List all available AI models grouped by provider. Use this when the user asks to see available models or change their model.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {}
    },
    tier: "read",
    async execute(args, ctx) {
      const providers: Record<string, string[]> = {};
      const registry = config.models?.registry ?? [];
      
      for (const entry of registry) {
        const parts = entry.id.split("/");
        const providerId = parts[0];
        if (!providers[providerId]) providers[providerId] = [];
        providers[providerId].push(entry.id);
      }
      
      return {
        ok: true,
        providers
      };
    }
  };

  const setModel: Tool = {
    name: "set_model",
    description: "Pin a specific model for the current conversation. Call list_models first if you are unsure of the exact model ID.",
    parameters: {
      type: "object",
      additionalProperties: false,
      required: ["modelId"],
      properties: {
        modelId: { type: "string", description: "The exact model ID to pin (e.g., 'nvidia/nemotron-3-super-120b-a12b'). To unpin and use auto-routing, pass 'auto'." }
      }
    },
    tier: "read",
    async execute(args, ctx) {
      const { modelId } = args as { modelId: string };
      const skyId = skyOf(ctx);
      
      if (modelId === "auto" || modelId === "") {
        setPinnedModel(skyId, null);
        return { ok: true, message: "Model selection reverted to auto-routing." };
      }
      
      // Verify it exists
      const registry = config.models?.registry ?? [];
      const exists = registry.find(e => e.id === modelId);
      if (!exists) {
        return { ok: false, error: `Model '${modelId}' not found in registry.` };
      }
      
      setPinnedModel(skyId, modelId);
      return { ok: true, message: `Model successfully pinned to '${modelId}' for this conversation.` };
    }
  };

  return [listModels, setModel];
}
