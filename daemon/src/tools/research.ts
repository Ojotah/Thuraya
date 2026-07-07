// Phase 4 — the research star's tools. start_research launches a staged background task
// (search → read → synthesize-with-the-user's-model); research_status/list poll it;
// cancel_research stops it between stages. The model typically opens a research star first
// and passes its starId so the star's payload evolves live as the task progresses.
// start_research is `reversible` (it can be cancelled; it spends web reads + one cost-gated
// model call), status reads are `read`.
import type { Tool, ToolContext } from "./registry.ts";
import type { ResearchManager } from "../research/manager.ts";

export function createResearchTools(manager: ResearchManager): Tool[] {
  const asContent = (t: ReturnType<ResearchManager["status"]>): Record<string, unknown> =>
    t
      ? {
          id: t.id, question: t.question, stage: t.stage, progress: t.progress,
          sources: t.sources, findings: t.findings, synthesis: t.synthesis, error: t.error,
          starId: t.starId, startedAt: t.startedAt, finishedAt: t.finishedAt,
        }
      : {};

  return [
    {
      name: "start_research",
      description:
        "Start a background research task: web-search the question, read the top sources (reader mode), then " +
        "synthesize an answer with the configured model. Open a research star FIRST (open_star kind=research) and " +
        "pass its starId so the star fills in live. Poll research_status; cancel with cancel_research.",
      parameters: {
        type: "object",
        required: ["question"],
        additionalProperties: false,
        properties: {
          question: { type: "string", description: "The research question." },
          starId: { type: "string", description: "The research star to fill in live (from open_star)." },
          max_sources: { type: "number", description: "How many sources to read (1-4, default 4)." },
        },
      },
      tier: "reversible",
      async execute(args, ctx?: ToolContext) {
        const { question, starId, max_sources } = args as { question: string; starId?: string; max_sources?: number };
        if (!question.trim()) return { ok: false, error: "Empty question." };
        const task = manager.start(question, { skyId: ctx?.skyId ?? null, starId: starId ?? null, maxSources: max_sources });
        return { ok: true, task: asContent(task) };
      },
    },
    {
      name: "research_status",
      description: "Poll a research task: stage (searching/reading/synthesizing/done/failed/cancelled), progress, sources, synthesis.",
      parameters: {
        type: "object",
        required: ["id"],
        additionalProperties: false,
        properties: { id: { type: "string" } },
      },
      tier: "read",
      async execute(args) {
        const { id } = args as { id: string };
        const t = manager.status(id);
        return t ? { ok: true, task: asContent(t) } : { ok: false, error: `No research task ${id}` };
      },
    },
    {
      name: "list_research",
      description: "List research tasks (newest first).",
      parameters: { type: "object", additionalProperties: false, properties: {} },
      tier: "read",
      async execute() {
        return { ok: true, tasks: manager.list().map((t) => ({ id: t.id, question: t.question, stage: t.stage, progress: t.progress })) };
      },
    },
    {
      name: "cancel_research",
      description: "Cancel a running research task.",
      parameters: {
        type: "object",
        required: ["id"],
        additionalProperties: false,
        properties: { id: { type: "string" } },
      },
      tier: "reversible",
      async execute(args) {
        const { id } = args as { id: string };
        return manager.cancel(id) ? { ok: true, cancelled: id } : { ok: false, error: `Task ${id} is not running.` };
      },
    },
  ];
}
