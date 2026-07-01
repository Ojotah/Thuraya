// The Node-side echo tool — the minimal built-in that proves a native tool round-trips
// through the same registry + envelope path as an MCP tool (§18.6 walking skeleton).
import type { Tool } from "./registry.ts";

export const echoTool: Tool = {
  name: "echo",
  description: "Echo a message straight back. Use to confirm the tool round-trip works.",
  tier: "read",
  parameters: {
    type: "object",
    additionalProperties: false,
    required: ["message"],
    properties: {
      message: { type: "string", description: "The text to echo back." },
    },
  },
  async execute(args): Promise<Record<string, unknown>> {
    const { message } = args as { message: string };
    return { echoed: message };
  },
};
