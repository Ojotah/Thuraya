// Background-job tools (THURAYA-PLAN.md Phase 3). The model starts a long-running command with
// run_job (SYSTEM tier — arbitrary command, gated like run_command), then polls it with
// job_status / job_output (read) or stops it with job_cancel (reversible). This is how a build,
// a test suite, or a data job runs without blocking the conversation.
import type { Tool } from "./registry.ts";
import type { BackgroundJobManager } from "../jobs/manager.ts";
import { resolve } from "node:path";

export function createJobTools(jobs: BackgroundJobManager): Tool[] {
  const runJob: Tool = {
    name: "run_job",
    description:
      "Start a long-running command as a BACKGROUND job (build, test suite, data pipeline) so the " +
      "conversation is not blocked. Returns a job id; poll it with job_status/job_output or stop it with " +
      "job_cancel. SYSTEM-tier: gated every time (arbitrary command).",
    parameters: {
      type: "object",
      required: ["command"],
      additionalProperties: false,
      properties: {
        command: { type: "string", description: "The command line to run in the background." },
        cwd: { type: "string", description: "Working directory (default: daemon cwd)." },
        max_runtime_ms: { type: "number", description: "Kill the job after this many ms (default 1h)." },
      },
    },
    tier: "system",
    confirmSummary(args: unknown): string {
      const { command, cwd } = args as { command: string; cwd?: string };
      return `SYSTEM: start a background job\n  ${command}\n${cwd ? `in ${resolve(cwd)}` : "in the current directory"}. Re-enter your passphrase to authorize.`;
    },
    async execute(args: unknown) {
      const { command, cwd, max_runtime_ms } = args as { command: string; cwd?: string; max_runtime_ms?: number };
      const rec = jobs.launch(command, { cwd: cwd ? resolve(cwd) : undefined, maxRuntimeMs: max_runtime_ms });
      return { ok: true, job: rec, note: "Job started. Poll job_status/job_output for progress." };
    },
  };

  const jobStatus: Tool = {
    name: "job_status",
    description: "Get a background job's status (running/done/failed/cancelled), exit code, and timing.",
    parameters: {
      type: "object",
      required: ["job_id"],
      additionalProperties: false,
      properties: { job_id: { type: "string" } },
    },
    tier: "read",
    async execute(args: unknown) {
      const { job_id } = args as { job_id: string };
      const rec = jobs.status(job_id);
      return rec ? { ok: true, job: rec } : { ok: false, error: `No job "${job_id}".` };
    },
  };

  const jobOutput: Tool = {
    name: "job_output",
    description: "Get a background job's captured output so far (stdout+stderr, most-recent-heavy if long).",
    parameters: {
      type: "object",
      required: ["job_id"],
      additionalProperties: false,
      properties: { job_id: { type: "string" } },
    },
    tier: "read",
    async execute(args: unknown) {
      const { job_id } = args as { job_id: string };
      return jobs.output(job_id) as Record<string, unknown>;
    },
  };

  const jobCancel: Tool = {
    name: "job_cancel",
    description: "Stop a running background job (SIGTERM, escalating to SIGKILL).",
    parameters: {
      type: "object",
      required: ["job_id"],
      additionalProperties: false,
      properties: { job_id: { type: "string" } },
    },
    tier: "reversible",
    async execute(args: unknown) {
      const { job_id } = args as { job_id: string };
      return jobs.cancel(job_id) as Record<string, unknown>;
    },
  };

  const jobList: Tool = {
    name: "job_list",
    description: "List all background jobs this session started, with their statuses.",
    parameters: { type: "object", additionalProperties: false, properties: {} },
    tier: "read",
    async execute() {
      return { ok: true, jobs: jobs.list() };
    },
  };

  return [runJob, jobStatus, jobOutput, jobCancel, jobList];
}
