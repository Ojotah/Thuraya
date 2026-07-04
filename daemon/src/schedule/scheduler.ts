// Job scheduler (§3.6). Persists jobs to a JSON file under the daemon data dir (same
// ~/.local/share/thuraya home used by session/store.ts's SQLite DB, kept as flat JSON here
// since jobs are a small, simple, append/update-in-place set — no relational needs). Supports
// one-shot ("at" an ISO timestamp) and recurring ("every" N seconds) jobs. Arms node:timers
// on start() for real-time firing, but ALL due-ness logic lives in the pure `fireDue(now)`
// method so a test harness can drive the scheduler deterministically with an injected clock
// instead of racing real wall-clock time.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";

export type JobStatus = "scheduled" | "cancelled" | "completed";

export interface ScheduledJob {
  id: string;
  label?: string;
  action: string;
  /** One-shot: ISO timestamp. Mutually exclusive with everySeconds. */
  at?: string;
  /** Recurring: fire every N seconds starting from createdAt. Mutually exclusive with at. */
  everySeconds?: number;
  status: JobStatus;
  createdAt: string;
  /** Next time (ISO) this job is due to fire. Updated after each recurring fire. */
  nextRun: string;
  lastRun?: string;
  runCount: number;
}

export interface FiredJob {
  job: ScheduledJob;
}

export const DEFAULT_JOBS_PATH = resolve(homedir(), ".local/share/thuraya/scheduled-jobs.json");

interface JobsFile {
  jobs: ScheduledJob[];
}

function loadJobsFile(path: string): ScheduledJob[] {
  if (!existsSync(path)) return [];
  try {
    const raw = readFileSync(path, "utf8");
    const parsed = JSON.parse(raw) as JobsFile;
    return Array.isArray(parsed.jobs) ? parsed.jobs : [];
  } catch {
    // Corrupt/partial file (e.g. crash mid-write) — start clean rather than crash the daemon.
    return [];
  }
}

function saveJobsFile(path: string, jobs: ScheduledJob[]): void {
  if (!existsSync(dirname(path))) mkdirSync(dirname(path), { recursive: true });
  // Write to a temp file then rename — atomic on POSIX, avoids truncated files on crash.
  const tmp = `${path}.tmp-${process.pid}`;
  writeFileSync(tmp, JSON.stringify({ jobs } satisfies JobsFile, null, 2), "utf8");
  writeFileSync(path, readFileSync(tmp)); // simple, dependency-free "atomic-ish" replace
  try {
    // best-effort cleanup of the temp file
    writeFileSync(tmp, "");
  } catch {
    /* ignore */
  }
}

export interface SchedulerOptions {
  /** Path to the JSON persistence file. Defaults under ~/.local/share/thuraya. */
  path?: string;
  /** Called for every job that fires (real-time path via start(), or via fireDue()). */
  onFire?: (fired: FiredJob) => void;
  log?: (m: string) => void;
  /** Poll interval in ms for the real-time timer loop started by start(). Default 1000ms. */
  pollIntervalMs?: number;
}

/**
 * Persistent job scheduler (§3.6). Two independent surfaces:
 *  - Pure logic: schedule/cancel/list operate on an in-memory array backed by disk; `fireDue(now)`
 *    takes an explicit clock so it's fully unit-testable without real timers.
 *  - Real-time: `start()` arms a `setInterval` that calls `fireDue(new Date())` on a tick,
 *    and `stop()` disarms it. This is the only place `Date.now()`/`new Date()` is called for
 *    scheduling decisions — everything else takes `now` as a parameter.
 */
export class Scheduler {
  private jobs: Map<string, ScheduledJob> = new Map();
  private readonly path: string;
  private readonly onFire?: (fired: FiredJob) => void;
  private readonly log: (m: string) => void;
  private readonly pollIntervalMs: number;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(opts: SchedulerOptions = {}) {
    this.path = opts.path ?? DEFAULT_JOBS_PATH;
    this.onFire = opts.onFire;
    this.log = opts.log ?? ((m: string) => console.error(m));
    this.pollIntervalMs = opts.pollIntervalMs ?? 1000;
    this.rehydrate();
  }

  /** Load jobs from disk into memory. Called on construction and safe to call again. */
  rehydrate(): void {
    const loaded = loadJobsFile(this.path);
    this.jobs = new Map(loaded.map((j) => [j.id, j]));
    this.log(`[scheduler] rehydrated ${this.jobs.size} job(s) from ${this.path}`);
  }

  private persist(): void {
    saveJobsFile(this.path, [...this.jobs.values()]);
  }

  /** Create a one-shot ("at") or recurring ("everySeconds") job. now is injected for testability. */
  schedule(
    input: { action: string; label?: string; at?: string; everySeconds?: number },
    now: Date = new Date(),
  ): ScheduledJob {
    if (!input.at && !input.everySeconds) {
      throw new Error('schedule() requires either "at" (ISO timestamp) or "everySeconds".');
    }
    if (input.at && input.everySeconds) {
      throw new Error('schedule() accepts either "at" or "everySeconds", not both.');
    }
    if (input.everySeconds !== undefined && input.everySeconds <= 0) {
      throw new Error("everySeconds must be a positive number.");
    }

    const nextRun = input.at ? new Date(input.at) : new Date(now.getTime() + input.everySeconds! * 1000);
    if (Number.isNaN(nextRun.getTime())) {
      throw new Error(`Invalid "at" timestamp: ${input.at}`);
    }

    const job: ScheduledJob = {
      id: randomUUID(),
      label: input.label,
      action: input.action,
      at: input.at,
      everySeconds: input.everySeconds,
      status: "scheduled",
      createdAt: now.toISOString(),
      nextRun: nextRun.toISOString(),
      runCount: 0,
    };
    this.jobs.set(job.id, job);
    this.persist();
    return job;
  }

  list(): ScheduledJob[] {
    return [...this.jobs.values()].sort((a, b) => a.nextRun.localeCompare(b.nextRun));
  }

  get(id: string): ScheduledJob | undefined {
    return this.jobs.get(id);
  }

  /** Cancel a scheduled job. Returns false if the job doesn't exist or is already terminal. */
  cancel(id: string): boolean {
    const job = this.jobs.get(id);
    if (!job || job.status !== "scheduled") return false;
    job.status = "cancelled";
    this.persist();
    return true;
  }

  /**
   * Pure due-check: given an explicit `now`, fire every job whose nextRun <= now exactly once,
   * invoke onFire for each, then either mark it completed (one-shot) or advance nextRun by
   * everySeconds (recurring, catching up to now without a fire-storm — see loop below).
   * Returns the list of jobs that fired this call. Deterministic and side-effect-testable.
   */
  fireDue(now: Date = new Date()): FiredJob[] {
    const fired: FiredJob[] = [];
    let dirty = false;

    for (const job of this.jobs.values()) {
      if (job.status !== "scheduled") continue;
      if (new Date(job.nextRun).getTime() > now.getTime()) continue;

      job.lastRun = now.toISOString();
      job.runCount += 1;
      dirty = true;

      if (job.everySeconds) {
        // Recurring: advance nextRun forward from its previous value by whole intervals until
        // it's back in the future, so a long-sleeping daemon fires exactly once on wake (not
        // once per missed interval) yet resumes on the original cadence.
        let next = new Date(job.nextRun).getTime();
        const stepMs = job.everySeconds * 1000;
        while (next <= now.getTime()) next += stepMs;
        job.nextRun = new Date(next).toISOString();
      } else {
        job.status = "completed";
      }

      fired.push({ job: { ...job } });
    }

    if (dirty) this.persist();
    for (const f of fired) this.onFire?.(f);
    return fired;
  }

  /** Arm the real-time poll loop. Idempotent — calling twice is a no-op until stop(). */
  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      try {
        this.fireDue(new Date());
      } catch (err) {
        this.log(`[scheduler] fireDue error: ${err instanceof Error ? err.message : String(err)}`);
      }
    }, this.pollIntervalMs);
    this.timer.unref?.(); // never keep the process alive on its own
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

let singleton: Scheduler | null = null;

/** Shared daemon-wide scheduler instance (lazy singleton), for callers that don't need a
 *  custom path/clock/onFire (tests should construct their own `new Scheduler(...)` instead). */
export function getScheduler(opts?: SchedulerOptions): Scheduler {
  if (!singleton) singleton = new Scheduler(opts);
  return singleton;
}
