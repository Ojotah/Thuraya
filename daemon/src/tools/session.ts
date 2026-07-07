// AI-to-AI sub-session tool (THURAYA-PLAN.md Phase 3, §5 "manage AI-to-AI sub-sessions").
// spawn_subagent runs a nested, self-contained turn with its own ephemeral sky and (optionally) a
// different CONFIGURED model, then returns the sub-agent's answer to the parent turn. This is how
// a big task is delegated — a worker session focused on one job — reimplemented clean-room from
// the odysseus-dev session pattern (§7).
//
// Invariants honored: the sub-turn runs through the SAME orchestrator + security engine (every
// tool it calls is guarded and audited exactly as the parent's are); the model is a CONFIG value
// (never auto-escalated — the requested model must be one the user configured, else the default
// is used); and recursion is depth-capped so a subagent cannot spawn subagents.
import type { Tool } from "./registry.ts";

export interface SubagentResult {
  ok: boolean;
  finalText?: string;
  model?: string;
  rounds?: number;
  starsOpened?: number;
  error?: string;
}

/** Runs one nested turn. Provided by buildRuntime; closes over the runtime's deps + depth guard. */
export type SubagentRunner = (input: { task: string; model?: string; skyId: string | null }) => Promise<SubagentResult>;

export function createSessionTools(run: SubagentRunner): Tool[] {
  const spawnSubagent: Tool = {
    name: "spawn_subagent",
    description:
      "Delegate a self-contained sub-task to a fresh worker session (its own context) and get back its " +
      "answer. Use for a focused chunk of work — analyze a file set, draft something, run a bounded " +
      "investigation — that would otherwise clutter this conversation. Optionally name a configured model " +
      "for the worker. The worker's own tool calls are permission-gated just like yours.",
    parameters: {
      type: "object",
      required: ["task"],
      additionalProperties: false,
      properties: {
        task: { type: "string", description: "The full, self-contained instruction for the worker session." },
        model: { type: "string", description: "Optional: a configured model id for the worker (defaults to the current model). Never used to escalate." },
      },
    },
    tier: "reversible",
    async execute(args: unknown, ctx) {
      const { task, model } = args as { task: string; model?: string };
      const res = await run({ task, model, skyId: ctx?.skyId ?? null });
      return res as unknown as Record<string, unknown>;
    },
  };

  return [spawnSubagent];
}
