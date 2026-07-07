// Background job manager (THURAYA-PLAN.md Phase 3, §5 "background jobs"). A long-running command
// runs detached in the daemon; the model starts it, then polls status/output or cancels it —
// the turn is not blocked waiting. Reimplemented clean-room in TS from the odysseus-dev bg-job
// pattern (§7 — pattern only): a per-job record with a bounded output ring, dual completion
// detection (exit event) and a max-runtime reaper.
//
// Scope note: jobs live in-memory for the daemon's lifetime (enough for Phase 3's "start a job,
// poll it" flow). Restart-safe file persistence and jobs that OPEN A STAR on their own when they
// finish are Phase 6 (proactivity) — deliberately not pre-built here.
import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";

export type JobStatus = "running" | "done" | "failed" | "cancelled";

export interface JobRecord {
  id: string;
  command: string;
  cwd: string;
  status: JobStatus;
  pid: number | null;
  startedAt: string;
  endedAt: string | null;
  exitCode: number | null;
  timedOut: boolean;
}

interface Job extends JobRecord {
  child: ChildProcess;
  output: string[]; // bounded ring of chunks (stdout+stderr interleaved)
  outputChars: number;
  timer: ReturnType<typeof setTimeout> | null;
}

const MAX_OUTPUT_CHARS = 64_000;
const DEFAULT_MAX_RUNTIME_MS = 3_600_000; // 1h

export class BackgroundJobManager {
  private jobs = new Map<string, Job>();
  private log: (m: string) => void;

  constructor(log: (m: string) => void = () => {}) {
    this.log = log;
  }

  /** Launch a detached command. Returns the job record (status "running"). */
  launch(command: string, opts: { cwd?: string; maxRuntimeMs?: number } = {}): JobRecord {
    const id = `job-${randomBytes(4).toString("hex")}`;
    const cwd = opts.cwd ?? process.cwd();
    const maxRuntimeMs = opts.maxRuntimeMs ?? DEFAULT_MAX_RUNTIME_MS;
    const child = spawn("/bin/sh", ["-c", command], { cwd, stdio: ["ignore", "pipe", "pipe"], detached: false });
    const job: Job = {
      id,
      command,
      cwd,
      status: "running",
      pid: child.pid ?? null,
      startedAt: new Date().toISOString(),
      endedAt: null,
      exitCode: null,
      timedOut: false,
      child,
      output: [],
      outputChars: 0,
      timer: null,
    };
    const append = (chunk: string) => {
      job.output.push(chunk);
      job.outputChars += chunk.length;
      while (job.outputChars > MAX_OUTPUT_CHARS && job.output.length > 1) {
        job.outputChars -= job.output.shift()!.length;
      }
    };
    child.stdout?.on("data", (b: Buffer) => append(b.toString("utf8")));
    child.stderr?.on("data", (b: Buffer) => append(b.toString("utf8")));
    child.on("error", (err) => {
      append(`[error] ${err.message}\n`);
      this.finish(job, "failed", null);
    });
    child.on("exit", (code) => this.finish(job, code === 0 ? "done" : "failed", code));
    job.timer = setTimeout(() => {
      if (job.status === "running") {
        job.timedOut = true;
        try { child.kill("SIGKILL"); } catch { /* already gone */ }
        this.finish(job, "failed", null);
      }
    }, maxRuntimeMs);
    this.jobs.set(id, job);
    this.log(`[jobs] launched ${id}: ${command}`);
    return this.record(job);
  }

  private finish(job: Job, status: JobStatus, exitCode: number | null): void {
    if (job.status !== "running") return;
    job.status = status;
    job.exitCode = exitCode;
    job.endedAt = new Date().toISOString();
    if (job.timer) { clearTimeout(job.timer); job.timer = null; }
    this.log(`[jobs] ${job.id} -> ${status}${exitCode != null ? ` (exit ${exitCode})` : ""}`);
  }

  status(id: string): JobRecord | null {
    const j = this.jobs.get(id);
    return j ? this.record(j) : null;
  }

  output(id: string): { ok: boolean; output?: string; status?: JobStatus; error?: string } {
    const j = this.jobs.get(id);
    if (!j) return { ok: false, error: `No job "${id}".` };
    return { ok: true, output: j.output.join(""), status: j.status };
  }

  cancel(id: string): { ok: boolean; error?: string } {
    const j = this.jobs.get(id);
    if (!j) return { ok: false, error: `No job "${id}".` };
    if (j.status !== "running") return { ok: true };
    try { j.child.kill("SIGTERM"); } catch { /* already gone */ }
    setTimeout(() => { if (j.status === "running") { try { j.child.kill("SIGKILL"); } catch { /* gone */ } } }, 2000);
    this.finish(j, "cancelled", null);
    return { ok: true };
  }

  list(): JobRecord[] {
    return [...this.jobs.values()].map((j) => this.record(j));
  }

  /** Stop the reaper timers (daemon shutdown). */
  dispose(): void {
    for (const j of this.jobs.values()) {
      if (j.timer) clearTimeout(j.timer);
      if (j.status === "running") { try { j.child.kill("SIGKILL"); } catch { /* gone */ } }
    }
  }

  private record(j: Job): JobRecord {
    return {
      id: j.id, command: j.command, cwd: j.cwd, status: j.status, pid: j.pid,
      startedAt: j.startedAt, endedAt: j.endedAt, exitCode: j.exitCode, timedOut: j.timedOut,
    };
  }
}
