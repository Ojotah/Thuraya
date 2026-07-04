// Scheduling tools (§3.6): let the model manage its own recurring/one-shot jobs instead of
// needing to "remember" to do things. All three tools delegate to a shared Scheduler instance
// (daemon/src/schedule/scheduler.ts) — daemon.ts constructs the Scheduler and passes it here
// via createScheduleTools() so job state (and thus persistence) is shared across every caller.
import type { Tool } from "./registry.ts";
import type { Scheduler } from "../schedule/scheduler.ts";

function serializeJob(job: {
  id: string;
  label?: string;
  action: string;
  at?: string;
  everySeconds?: number;
  status: string;
  createdAt: string;
  nextRun: string;
  lastRun?: string;
  runCount: number;
}) {
  return {
    id: job.id,
    label: job.label,
    action: job.action,
    when: job.everySeconds ? { everySeconds: job.everySeconds } : { at: job.at },
    status: job.status,
    created_at: job.createdAt,
    next_run: job.nextRun,
    last_run: job.lastRun,
    run_count: job.runCount,
  };
}

/**
 * Build the three scheduling tools bound to a single Scheduler instance.
 * Wire into daemon.ts as:
 *   const scheduler = new Scheduler({ onFire: (fired) => { ...emit + notify... } });
 *   scheduler.start();
 *   for (const tool of createScheduleTools(scheduler)) registry.register(tool);
 */
export function createScheduleTools(scheduler: Scheduler): Tool[] {
  const scheduleTaskTool: Tool = {
    name: "schedule_task",
    description:
      "Schedule a task to run later: either once at a specific time (\"at\", ISO 8601) or " +
      "repeatedly every N seconds (\"everySeconds\"). The action is a short natural-language " +
      "description of what to do when the job fires (e.g. \"back up the notes folder\") — " +
      "the daemon will surface it as a notification/prompt when due, it does not itself run " +
      "arbitrary code (§8: no raw shell to the model).",
    parameters: {
      type: "object",
      required: ["when", "action"],
      additionalProperties: false,
      properties: {
        when: {
          type: "object",
          additionalProperties: false,
          properties: {
            at: { type: "string", description: "ISO 8601 timestamp for a one-shot job, e.g. 2026-07-04T09:00:00.000Z." },
            everySeconds: { type: "number", description: "Recurring interval in seconds (e.g. 86400 for daily)." },
          },
        },
        action: { type: "string", description: "What to do when the job fires." },
        label: { type: "string", description: "Optional short human-readable label for the job." },
      },
    },
    tier: "reversible",
    async execute(args: unknown) {
      const { when, action, label } = args as {
        when: { at?: string; everySeconds?: number };
        action: string;
        label?: string;
      };
      try {
        const job = scheduler.schedule({ at: when?.at, everySeconds: when?.everySeconds, action, label });
        return { ok: true, job: serializeJob(job) };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) };
      }
    },
  };

  const listScheduledTasksTool: Tool = {
    name: "list_scheduled_tasks",
    description: "List all scheduled tasks (scheduled, cancelled, and completed), soonest next-run first.",
    parameters: { type: "object", additionalProperties: false, properties: {} },
    tier: "read",
    async execute() {
      return { ok: true, jobs: scheduler.list().map(serializeJob) };
    },
  };

  const cancelTaskTool: Tool = {
    name: "cancel_task",
    description: "Cancel a previously scheduled task by its id (see list_scheduled_tasks).",
    parameters: {
      type: "object",
      required: ["id"],
      additionalProperties: false,
      properties: {
        id: { type: "string", description: "The job id to cancel." },
      },
    },
    tier: "reversible",
    async execute(args: unknown) {
      const { id } = args as { id: string };
      const cancelled = scheduler.cancel(id);
      if (!cancelled) return { ok: false, error: `No scheduled (non-terminal) job found with id ${id}` };
      return { ok: true, id, status: "cancelled" };
    },
  };

  return [scheduleTaskTool, listScheduledTasksTool, cancelTaskTool];
}
