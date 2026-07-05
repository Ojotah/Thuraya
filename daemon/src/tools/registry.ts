// Tool registry. Every tool — whether implemented in Node or reached over MCP (§18.2) —
// is the SAME shape here: a name, a plain JSON Schema, a permission tier (§8, enum stub
// in Phase 0), and an execute() that returns structured, model-facing content. The model
// cannot tell a Node tool from a Python MCP tool; that is the invariant (§18.2).
import type { ToolDef } from "../model/types.ts";
import type { ToolResult } from "@thuraya/shared";
import { isRawShellTool } from "../permission/tiers.ts";

export type Tier = ToolResult["tier"];

/**
 * Ambient per-call context (Phase 1, additive). The AMBIENT facts a tool may need — which sky
 * the turn belongs to, which modality formed it — passed by the security engine alongside the
 * model-authored args. Never model-controlled: the model cannot address another sky, because
 * skyId comes from the turn, not from tool arguments (the sky-isolation boundary).
 */
export interface ToolContext {
  skyId: string | null;
  modality: ToolResult["modality"];
}

export interface Tool extends ToolDef {
  /** Static, declared tier by blast radius (§8). May be raised per-call by resolveTier(). */
  tier: Tier;
  /**
   * Optional per-call tier resolver (§8: "tiered by blast radius, not tool name"). Lets one
   * tool escalate for specific arguments — e.g. write_file is `reversible` for a new path but
   * `destructive` when it would overwrite an existing file. The security engine takes the MAX
   * of `tier` and this; it can only ever RAISE the tier.
   */
  resolveTier?(args: unknown): Tier;
  /**
   * Optional list of filesystem paths this call will mutate. The security engine snapshots
   * them before executing (reversible → to back one-tap undo; destructive → mandatory, §8).
   */
  snapshotTargets?(args: unknown): string[];
  /**
   * Optional human-readable confirmation prompt for a gated action. Used to SHOW the user what
   * they are about to approve — e.g. the full contents of a web-sourced install script (§12),
   * so nothing is ever run `curl | bash`-blind. Falls back to a generic summary if absent.
   */
  confirmSummary?(args: unknown): string;
  /**
   * Returns the structured `content` object for the tool-result envelope. `ctx` (Phase 1,
   * additive + optional) carries ambient turn facts; tools that don't need it ignore it.
   */
  execute(args: unknown, ctx?: ToolContext): Promise<Record<string, unknown>>;
}

export class ToolRegistry {
  private tools = new Map<string, Tool>();

  register(tool: Tool): void {
    if (this.tools.has(tool.name)) throw new Error(`Tool "${tool.name}" already registered.`);
    // No raw shell to the model (§8): refuse to expose a generic arbitrary-command executor.
    // Every capability must be a named, validated tool — this is defense-in-depth alongside
    // the verify-harness invariant check.
    if (isRawShellTool(tool)) {
      throw new Error(
        `Refusing to register "${tool.name}": looks like a generic raw-shell / arbitrary-command ` +
          `executor, which must never be exposed to the model (§8). Wrap the capability in a named, ` +
          `validated tool instead.`,
      );
    }
    this.tools.set(tool.name, tool);
  }

  get(name: string): Tool | undefined {
    return this.tools.get(name);
  }

  /** The definitions handed to the model adapter (name/description/JSON Schema only). */
  defs(): ToolDef[] {
    return [...this.tools.values()].map(({ name, description, parameters }) => ({
      name,
      description,
      parameters,
    }));
  }

  list(): Tool[] {
    return [...this.tools.values()];
  }
}
