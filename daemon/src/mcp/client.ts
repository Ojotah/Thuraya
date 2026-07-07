// MCP host side (§18.2). The daemon launches each Python capability group as a child
// process and speaks MCP over stdio — no bespoke RPC. Tools discovered here are added to
// the same ToolRegistry as native Node tools, so they are indistinguishable to the model.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import type { Tier, Tool, ToolRegistry } from "../tools/registry.ts";

export interface McpServerSpec {
  command: string;
  args: string[];
  cwd?: string;
  /** Default permission tier applied to every tool this server exposes (§8). */
  tier: Tier;
  /**
   * Phase 3 (additive): per-tool tier override. A single sidecar can expose tools of MIXED blast
   * radius — e.g. the PTY server's pty_read is `read` but pty_open spawns a program (`system`).
   * Return a Tier for a given tool name to raise/set it; return undefined to keep `tier`.
   * Tiers still only ever RAISE at the engine (tiers.ts); this sets the tool's declared floor.
   */
  tierFor?(name: string): Tier | undefined;
}

export class McpHost {
  private clients: Client[] = [];

  /** Launch an MCP server over stdio, discover its tools, and register them. */
  async addServer(registry: ToolRegistry, spec: McpServerSpec): Promise<string[]> {
    const transport = new StdioClientTransport({
      command: spec.command,
      args: spec.args,
      cwd: spec.cwd,
      // Inherit stderr so the child's diagnostics are visible; stdout is the MCP channel.
      stderr: "inherit",
    });
    const client = new Client({ name: "thuraya-daemon", version: "0.0.0" });
    await client.connect(transport);
    this.clients.push(client);

    const { tools } = await client.listTools();
    const names: string[] = [];
    for (const t of tools) {
      const tool: Tool = {
        name: t.name,
        description: t.description ?? t.name,
        parameters: (t.inputSchema as object) ?? { type: "object" },
        tier: spec.tierFor?.(t.name) ?? spec.tier,
        async execute(args): Promise<Record<string, unknown>> {
          const res = await client.callTool({ name: t.name, arguments: (args ?? {}) as Record<string, unknown> });
          return parseMcpResult(res);
        },
      };
      registry.register(tool);
      names.push(t.name);
    }
    return names;
  }

  async close(): Promise<void> {
    await Promise.all(this.clients.map((c) => c.close().catch(() => {})));
    this.clients = [];
  }
}

/** Normalize an MCP tool result into a structured content object for the envelope. */
function parseMcpResult(res: unknown): Record<string, unknown> {
  const r = res as {
    structuredContent?: unknown;
    content?: Array<{ type: string; text?: string }>;
    isError?: boolean;
  };
  if (r.structuredContent && typeof r.structuredContent === "object") {
    return r.structuredContent as Record<string, unknown>;
  }
  const textPart = (r.content ?? []).find((c) => c.type === "text");
  if (textPart?.text) {
    try {
      const parsed = JSON.parse(textPart.text);
      if (parsed && typeof parsed === "object") return parsed as Record<string, unknown>;
      return { value: parsed };
    } catch {
      return { text: textPart.text };
    }
  }
  return { raw: r.content ?? null };
}
