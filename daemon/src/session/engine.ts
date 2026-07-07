// Per-sky session/context engine (§13.5). A sky = a session with its own rolling
// context, trimming policy, and persistence via SQLite. Skies persist and resume
// until explicitly deleted. Cross-sky long-term memory (§3.8) is P15.
import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { openDb, DEFAULT_DB_PATH } from "./store.ts";
import type { ChatMessage } from "../model/types.ts";

/** A DB handle plus whether this instance owns it (owns => close() closes the connection). */
type DbSource = string | { db: DatabaseSync };

export interface SkyMeta {
  id: string;
  createdAt: string;
  deviceId?: string;
  model?: string;
  state: "active" | "archived";
  /** Phase 2 (additive): last detected request language for this sky (e.g. "ar", "en"). */
  language?: string;
  /** Phase 2 (additive): star arrangement direction derived from that language (§1.4). */
  direction?: "rtl" | "ltr";
}

function rowToMeta(row: Record<string, unknown>): SkyMeta {
  return {
    id: String(row.id),
    createdAt: String(row.created_at),
    deviceId: row.device_id ? String(row.device_id) : undefined,
    model: row.model ? String(row.model) : undefined,
    state: (row.state as "active" | "archived") ?? "active",
    language: row.language ? String(row.language) : undefined,
    direction: row.direction === "rtl" || row.direction === "ltr" ? row.direction : undefined,
  };
}

const MAX_MESSAGES_IN_CONTEXT = 40;

export class SkyEngine {
  private db: DatabaseSync;
  private ownsDb: boolean;

  /**
   * @param src A path (SkyEngine opens + owns the connection) or an already-open shared
   *            connection `{ db }` (SkyEngine borrows it and won't close it). Sharing one
   *            connection lets the security subsystems (§8/§13.7) reuse the same DB file
   *            without a second SQLite handle.
   */
  constructor(src?: DbSource) {
    if (src && typeof src === "object") {
      this.db = src.db;
      this.ownsDb = false;
    } else {
      this.db = openDb(src ?? DEFAULT_DB_PATH);
      this.ownsDb = true;
    }
  }

  createSky(opts: { id?: string; deviceId?: string; model?: string } = {}): SkyMeta {
    const id = opts.id ?? `sky-${randomUUID()}`;
    const now = new Date().toISOString();
    this.db
      .prepare("INSERT OR REPLACE INTO sessions (id, created_at, device_id, model, state) VALUES (?, ?, ?, ?, ?)")
      .run(id, now, opts.deviceId ?? null, opts.model ?? null, "active");
    return { id, createdAt: now, deviceId: opts.deviceId, model: opts.model, state: "active" };
  }

  resumeSky(id: string): SkyMeta | null {
    const row = this.db.prepare("SELECT * FROM sessions WHERE id = ?").get(id) as Record<string, unknown> | undefined;
    if (!row) return null;
    return rowToMeta(row);
  }

  /**
   * Phase 2: persist the last detected request language + arrangement direction for a sky,
   * so a resuming client restores the same star arrangement (§1.4). Per-turn detection
   * lives in the orchestrator; this is only the durable record of the latest value.
   */
  setTurnLanguage(skyId: string, language: string, direction: "rtl" | "ltr"): void {
    this.db.prepare("UPDATE sessions SET language = ?, direction = ? WHERE id = ?").run(language, direction, skyId);
  }

  setPinnedModel(skyId: string, modelId: string | null): void {
    this.db.prepare("UPDATE sessions SET model = ? WHERE id = ?").run(modelId, skyId);
  }

  /**
   * The most recently active sky, regardless of which device created it (§10: "task/session
   * state lives in the daemon, not the client, so any device reconnecting mid-task just
   * resumes the same session"). Thuraya is single-user, so "the active sky" is well-defined —
   * a second device with no explicit skyId joins whatever the first device is doing.
   */
  latestActiveSky(): SkyMeta | null {
    const row = this.db
      .prepare("SELECT * FROM sessions WHERE state = 'active' ORDER BY created_at DESC LIMIT 1")
      .get() as Record<string, unknown> | undefined;
    if (!row) return null;
    return rowToMeta(row);
  }

  /** Resume the given sky if it exists, else the latest active sky, else create a fresh one. */
  resumeOrCreateSky(opts: { id?: string | null; deviceId?: string; model?: string } = {}): { sky: SkyMeta; resumed: boolean } {
    if (opts.id) {
      const found = this.resumeSky(opts.id);
      if (found) return { sky: found, resumed: true };
    }
    const latest = this.latestActiveSky();
    if (latest) return { sky: latest, resumed: true };
    return { sky: this.createSky({ deviceId: opts.deviceId, model: opts.model }), resumed: false };
  }

  listSkies(): SkyMeta[] {
    const rows = this.db.prepare("SELECT * FROM sessions ORDER BY created_at DESC").all() as Record<string, unknown>[];
    return rows.map(rowToMeta);
  }

  appendMessage(skyId: string, role: ChatMessage["role"], content: string): void {
    const id = `msg-${randomUUID()}`;
    const now = new Date().toISOString();
    this.db
      .prepare("INSERT INTO messages (id, session_id, role, content, ts) VALUES (?, ?, ?, ?, ?)")
      .run(id, skyId, role, content, now);
  }

  /**
   * Rolling context: the most recent MAX_MESSAGES_IN_CONTEXT messages in chronological
   * order. Full summarisation/RAG trimming is P2+.
   */
  getContext(skyId: string): ChatMessage[] {
    const rows = this.db
      .prepare("SELECT role, content FROM messages WHERE session_id = ? ORDER BY ts DESC LIMIT ?")
      .all(skyId, MAX_MESSAGES_IN_CONTEXT) as { role: string; content: string }[];
    return rows.reverse().map((r) => ({ role: r.role as ChatMessage["role"], content: r.content }));
  }

  deleteSky(id: string): void {
    this.db.prepare("DELETE FROM stars WHERE sky_id = ?").run(id);
    this.db.prepare("DELETE FROM messages WHERE session_id = ?").run(id);
    this.db.prepare("DELETE FROM sessions WHERE id = ?").run(id);
  }

  archiveSky(id: string): void {
    this.db.prepare("UPDATE sessions SET state = ? WHERE id = ?").run("archived", id);
  }

  close(): void {
    if (this.ownsDb) this.db.close();
  }
}
