// The StarEngine (THURAYA-PLAN.md Phase 1) — the app side of the star-lifecycle contract.
// The MODEL decides which star to open/evolve/close/collapse (via the star tools); THIS class
// derives the validated StarEvent deterministically: it owns star identity, the astronomical
// instance name, the state machine, revisions, and persistence. The model never authors
// markup and never fabricates ids — starId, name, state, and revision are all engine-assigned.
//
// Sky isolation (Phase 1 boundary): every method takes a skyId and refuses to touch a star
// that belongs to another sky. There is deliberately NO cross-sky query in this class — a sky
// sees other skies only through the shared memory layer (Phase 4), never through star state.
//
// Lifecycle state machine (§1.3):
//   open     : (new)                → open       — a point of light splits from the Pleiades
//   update   : open                 → open       — the star's content evolves (rev bump)
//   close    : open                 → closed     — lingers as a dormant closed star
//   collapse : open | closed        → collapsed  — transforms back into a star in the sky
//   reopen   : closed | collapsed   → open       — meteor-streak re-entry
import { randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import {
  assertStarEvent,
  assignStarName,
  type StarEvent,
  type StarKind,
  type StarName,
  type StarStateName,
} from "@thuraya/shared";
import { openDb, DEFAULT_DB_PATH } from "../session/store.ts";

type DbSource = string | { db: DatabaseSync };

export interface StarRecord {
  id: string;
  skyId: string;
  kind: StarKind;
  name: StarName;
  title: string | null;
  state: StarStateName;
  revision: number;
  payload: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export class StarLifecycleError extends Error {
  constructor(
    public code: "unknown_star" | "not_in_this_sky" | "bad_transition" | "no_sky",
    message: string,
  ) {
    super(message);
    this.name = "StarLifecycleError";
  }
}

type Listener = (event: StarEvent) => void;

export class StarEngine {
  private db: DatabaseSync;
  private ownsDb: boolean;
  private listeners = new Set<Listener>();

  constructor(src?: DbSource) {
    if (src && typeof src === "object") {
      this.db = src.db;
      this.ownsDb = false;
    } else {
      this.db = openDb(src ?? DEFAULT_DB_PATH);
      this.ownsDb = true;
    }
  }

  /** Subscribe to validated star events (e.g. the orchestrator forwarding to the stream). */
  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  // ── lifecycle transitions (each returns the validated StarEvent) ─────────────

  open(skyId: string, kind: StarKind, opts: { title?: string | null; payload?: Record<string, unknown> | null; reason?: string | null } = {}): StarEvent {
    this.requireSky(skyId);
    const id = `st-${randomBytes(4).toString("hex")}`;
    const taken = new Set(this.list(skyId).map((s) => s.name.latin));
    const name = assignStarName(taken);
    const now = new Date().toISOString();
    this.db
      .prepare(
        "INSERT INTO stars (id, sky_id, kind, name_latin, name_arabic, title, state, revision, payload_json, created_at, updated_at) " +
          "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(id, skyId, kind, name.latin, name.arabic, opts.title ?? null, "open", 1, jsonOrNull(opts.payload), now, now);
    return this.emit({
      contract: "star-lifecycle/1",
      skyId,
      starId: id,
      action: "open",
      kind,
      name,
      title: opts.title ?? null,
      state: "open",
      revision: 1,
      payload: opts.payload ?? null,
      reason: opts.reason ?? null,
      ts: now,
    });
  }

  update(skyId: string, starId: string, payload: Record<string, unknown>, opts: { title?: string | null; reason?: string | null } = {}): StarEvent {
    const star = this.mustGet(skyId, starId);
    if (star.state !== "open") {
      throw new StarLifecycleError(
        "bad_transition",
        `Star ${starId} (${star.name.latin}) is ${star.state}; reopen it before updating.`,
      );
    }
    return this.transition(star, "update", "open", { payload, title: opts.title === undefined ? star.title : opts.title, reason: opts.reason ?? null });
  }

  close(skyId: string, starId: string, opts: { reason?: string | null } = {}): StarEvent {
    const star = this.mustGet(skyId, starId);
    if (star.state !== "open") {
      throw new StarLifecycleError("bad_transition", `Star ${starId} (${star.name.latin}) is ${star.state}, not open; it cannot close.`);
    }
    return this.transition(star, "close", "closed", { reason: opts.reason ?? null });
  }

  collapse(skyId: string, starId: string, opts: { reason?: string | null } = {}): StarEvent {
    const star = this.mustGet(skyId, starId);
    if (star.state === "collapsed") {
      throw new StarLifecycleError("bad_transition", `Star ${starId} (${star.name.latin}) is already collapsed into the sky.`);
    }
    return this.transition(star, "collapse", "collapsed", { reason: opts.reason ?? null });
  }

  reopen(skyId: string, starId: string, opts: { reason?: string | null } = {}): StarEvent {
    const star = this.mustGet(skyId, starId);
    if (star.state === "open") {
      throw new StarLifecycleError("bad_transition", `Star ${starId} (${star.name.latin}) is already open.`);
    }
    return this.transition(star, "reopen", "open", { reason: opts.reason ?? null });
  }

  // ── queries (all sky-scoped; the isolation boundary) ─────────────────────────

  get(skyId: string, starId: string): StarRecord | null {
    const row = this.db.prepare("SELECT * FROM stars WHERE id = ?").get(starId) as Record<string, unknown> | undefined;
    if (!row) return null;
    const rec = toRecord(row);
    // Existence across the boundary is not leaked: "not yours" and "not there" look identical.
    if (rec.skyId !== skyId) return null;
    return rec;
  }

  list(skyId: string): StarRecord[] {
    const rows = this.db.prepare("SELECT * FROM stars WHERE sky_id = ? ORDER BY created_at").all(skyId) as Record<string, unknown>[];
    return rows.map(toRecord);
  }

  /**
   * The compact star-state block fed back into the model call each turn (Phase 1 "sky context
   * feedback"): what is currently in THIS sky, with the ids the model needs to evolve stars.
   */
  contextBlock(skyId: string): string | null {
    // The "thinking" star is app-owned narration (the orchestrator writes it, not the model),
    // so it is kept out of the model's star context — the model neither sees nor manages it.
    const stars = this.list(skyId).filter((s) => s.kind !== "thinking");
    if (stars.length === 0) return null;
    // Deliberately machine-legible (starId=… key=value): weak/local models must be able to
    // lift the id without reasoning. Never ask the user for a starId — it is always here.
    const lines = stars.map((s) => {
      const title = s.title ? ` title="${s.title}"` : "";
      return `- starId=${s.id} kind=${s.kind} state=${s.state} rev=${s.revision} name=${s.name.latin} (${s.name.arabic})${title}`;
    });
    return `Stars currently in this sky — pass these exact starId values to update_star/close_star/collapse_star/reopen_star:\n${lines.join("\n")}`;
  }

  /**
   * Permanently remove a star (a user-initiated close = real deletion, §1.3 "real removal").
   * Sky-scoped like every other method; returns true if a row was removed. This emits NO
   * StarEvent — deletion is not one of the frozen lifecycle transitions (open/update/close/
   * collapse/reopen). The client already removed the window; deletion just ensures the star is
   * not resent as `initialStars` on the next resume/reconnect. Distinct from close (→ dormant)
   * and collapse (→ back into the sky), which the MODEL uses and which persist reopenable state.
   */
  delete(skyId: string, starId: string): boolean {
    this.requireSky(skyId);
    if (!this.get(skyId, starId)) return false; // not in this sky (or gone) — nothing to remove
    this.db.prepare("DELETE FROM stars WHERE id = ? AND sky_id = ?").run(starId, skyId);
    return true;
  }

  dispose(): void {
    if (this.ownsDb) this.db.close();
  }

  // ── internals ─────────────────────────────────────────────────────────────────

  private requireSky(skyId: string): void {
    if (!skyId) throw new StarLifecycleError("no_sky", "This turn has no sky; stars need a sky to live in.");
  }

  private mustGet(skyId: string, starId: string): StarRecord {
    this.requireSky(skyId);
    const rec = this.get(skyId, starId);
    if (!rec) {
      throw new StarLifecycleError(
        "unknown_star",
        `No star "${starId}" in this sky. Only stars listed in the sky context can be addressed.`,
      );
    }
    return rec;
  }

  private transition(
    star: StarRecord,
    action: StarEvent["action"],
    nextState: StarStateName,
    delta: { payload?: Record<string, unknown> | null; title?: string | null; reason?: string | null },
  ): StarEvent {
    const now = new Date().toISOString();
    const revision = star.revision + 1;
    const payload = delta.payload !== undefined ? delta.payload : star.payload;
    const title = delta.title !== undefined ? delta.title : star.title;
    this.db
      .prepare("UPDATE stars SET state = ?, revision = ?, payload_json = ?, title = ?, updated_at = ? WHERE id = ?")
      .run(nextState, revision, jsonOrNull(payload), title, now, star.id);
    return this.emit({
      contract: "star-lifecycle/1",
      skyId: star.skyId,
      starId: star.id,
      action,
      kind: star.kind,
      name: star.name,
      title,
      state: nextState,
      revision,
      payload,
      reason: delta.reason ?? null,
      ts: now,
    });
  }

  /** Every event is validated against the frozen contract BEFORE it leaves the engine. */
  private emit(event: StarEvent): StarEvent {
    const validated = assertStarEvent<StarEvent>(event);
    for (const fn of this.listeners) fn(validated);
    return validated;
  }
}

function jsonOrNull(payload: Record<string, unknown> | null | undefined): string | null {
  return payload == null ? null : JSON.stringify(payload);
}

function toRecord(row: Record<string, unknown>): StarRecord {
  return {
    id: String(row.id),
    skyId: String(row.sky_id),
    kind: String(row.kind) as StarKind,
    name: { latin: String(row.name_latin), arabic: String(row.name_arabic) },
    title: row.title == null ? null : String(row.title),
    state: String(row.state) as StarStateName,
    revision: Number(row.revision),
    payload: row.payload_json == null ? null : (JSON.parse(String(row.payload_json)) as Record<string, unknown>),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}
