// Phase 4 — the research star's engine (§5 Phase 4: "a research star (background task +
// progress + cancel)"). A research run is a staged background task: search → read the top
// sources (reader extraction) → synthesize with the USER'S model (invariant #8 — the
// intelligence is always the user's model API). Progress lands two ways: pollable status
// (research_status) and, when the run was born inside a star, live update() calls on that
// research star so the payload evolves on screen. Cancellation is checked between stages
// and between source reads.
//
// The search and read steps are injected as callbacks built from the SAME registry tools
// (web_search / read_page) so their behavior — SSRF guard, untrusted marking, truncation —
// is identical to a model-initiated call. The synthesize callback is wrapped by daemon.ts
// with the cost governor's pre-flight, so research honors cost-as-a-gate (§13.7).
import { randomUUID } from "node:crypto";
import type { StarEngine } from "../stars/engine.ts";

export type ResearchStage = "queued" | "searching" | "reading" | "synthesizing" | "done" | "failed" | "cancelled";

export interface ResearchSource {
  title: string;
  url: string;
  snippet?: string;
  read: boolean;
  chars?: number;
}

export interface ResearchTask {
  id: string;
  question: string;
  stage: ResearchStage;
  progress: number; // 0..1
  sources: ResearchSource[];
  findings: string[];
  synthesis: string | null;
  error: string | null;
  skyId: string | null;
  starId: string | null;
  startedAt: string;
  finishedAt: string | null;
}

export interface ResearchDeps {
  search(query: string): Promise<Array<{ title: string; url: string; snippet?: string }>>;
  read(url: string): Promise<{ ok: boolean; title?: string | null; text?: string; error?: string }>;
  /** Synthesize with the user's configured model (cost-gated by the wrapper in daemon.ts). */
  synthesize(question: string, notes: string[]): Promise<string>;
  log?: (m: string) => void;
}

const MAX_SOURCES = 4;
const NOTE_CHARS = 6_000;

export class ResearchManager {
  private tasks = new Map<string, ResearchTask>();
  private cancelled = new Set<string>();

  constructor(private deps: ResearchDeps, private stars?: StarEngine) {}

  start(question: string, opts: { skyId?: string | null; starId?: string | null; maxSources?: number } = {}): ResearchTask {
    const task: ResearchTask = {
      id: `res-${randomUUID().slice(0, 8)}`,
      question,
      stage: "queued",
      progress: 0,
      sources: [],
      findings: [],
      synthesis: null,
      error: null,
      skyId: opts.skyId ?? null,
      starId: opts.starId ?? null,
      startedAt: new Date().toISOString(),
      finishedAt: null,
    };
    this.tasks.set(task.id, task);
    // Fire and forget — status is pollable; the star updates live.
    void this.run(task, Math.max(1, Math.min(MAX_SOURCES, opts.maxSources ?? MAX_SOURCES)));
    return task;
  }

  status(id: string): ResearchTask | null {
    return this.tasks.get(id) ?? null;
  }

  list(): ResearchTask[] {
    return [...this.tasks.values()].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }

  cancel(id: string): boolean {
    const task = this.tasks.get(id);
    if (!task || task.stage === "done" || task.stage === "failed" || task.stage === "cancelled") return false;
    this.cancelled.add(id);
    return true;
  }

  private isCancelled(task: ResearchTask): boolean {
    if (!this.cancelled.has(task.id)) return false;
    task.stage = "cancelled";
    task.finishedAt = new Date().toISOString();
    this.pushStar(task, "Research cancelled");
    return true;
  }

  /** Mirror the task into its research star's payload (plain data; the client renders). */
  private pushStar(task: ResearchTask, reason: string): void {
    if (!this.stars || !task.skyId || !task.starId) return;
    try {
      const star = this.stars.get(task.skyId, task.starId);
      if (!star) return;
      if (star.state !== "open") this.stars.reopen(task.skyId, task.starId, { reason });
      this.stars.update(
        task.skyId,
        task.starId,
        {
          question: task.question,
          taskId: task.id,
          stage: task.stage,
          progress: task.progress,
          sources: task.sources as unknown as Record<string, unknown>[],
          findings: task.findings,
          synthesis: task.synthesis,
          error: task.error,
        },
        { reason },
      );
    } catch (err) {
      this.deps.log?.(`[research] star update failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  private async run(task: ResearchTask, maxSources: number): Promise<void> {
    const log = this.deps.log ?? (() => {});
    try {
      // ── stage 1: search ──
      task.stage = "searching";
      task.progress = 0.1;
      this.pushStar(task, "Research: searching");
      const results = await this.deps.search(task.question);
      if (this.isCancelled(task)) return;
      task.sources = results.slice(0, maxSources).map((r) => ({ title: r.title, url: r.url, snippet: r.snippet, read: false }));
      task.progress = 0.25;
      this.pushStar(task, `Research: ${task.sources.length} source(s) found`);
      if (task.sources.length === 0) {
        task.stage = "failed";
        task.error = "Search returned no sources (offline?).";
        task.finishedAt = new Date().toISOString();
        this.pushStar(task, "Research failed: no sources");
        return;
      }

      // ── stage 2: read sources ──
      task.stage = "reading";
      this.pushStar(task, "Research: reading sources");
      const notes: string[] = [];
      for (let i = 0; i < task.sources.length; i++) {
        if (this.isCancelled(task)) return;
        const src = task.sources[i];
        const page = await this.deps.read(src.url);
        if (page.ok && page.text) {
          const note = page.text.slice(0, NOTE_CHARS);
          notes.push(`[${i + 1}] ${page.title ?? src.title} — ${src.url}\n${note}`);
          src.read = true;
          src.chars = note.length;
          task.findings.push(`Read: ${page.title ?? src.title}`);
        } else {
          task.findings.push(`Could not read ${src.url}: ${page.error ?? "unknown error"}`);
        }
        task.progress = 0.25 + 0.45 * ((i + 1) / task.sources.length);
        this.pushStar(task, `Research: read ${i + 1}/${task.sources.length}`);
      }

      // ── stage 3: synthesize with the user's model ──
      if (this.isCancelled(task)) return;
      task.stage = "synthesizing";
      task.progress = 0.75;
      this.pushStar(task, "Research: synthesizing");
      if (notes.length === 0) {
        task.stage = "failed";
        task.error = "No source could be read.";
      } else {
        task.synthesis = await this.deps.synthesize(task.question, notes);
        task.stage = "done";
        task.progress = 1;
      }
      task.finishedAt = new Date().toISOString();
      this.pushStar(task, task.stage === "done" ? "Research complete" : "Research failed");
      log(`[research] ${task.id} ${task.stage} (${task.sources.filter((s) => s.read).length}/${task.sources.length} sources read)`);
    } catch (err) {
      if (this.isCancelled(task)) return;
      task.stage = "failed";
      task.error = err instanceof Error ? err.message : String(err);
      task.finishedAt = new Date().toISOString();
      this.pushStar(task, "Research failed");
      log(`[research] ${task.id} failed: ${task.error}`);
    }
  }
}
