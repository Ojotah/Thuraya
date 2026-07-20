import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { homedir } from "node:os";
import { resolve } from "node:path";
import type { IStorageEngine, SkyMeta } from "./types.ts";

export const DEFAULT_DB_PATH = resolve(homedir(), ".local/share/thuraya/thuraya.db");

export class NodeSqliteStorage implements IStorageEngine {
  private db: DatabaseSync;

  constructor(path = DEFAULT_DB_PATH) {
    if (!existsSync(dirname(path))) mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
  }

  init(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id          TEXT PRIMARY KEY,
        created_at  TEXT NOT NULL,
        device_id   TEXT,
        model       TEXT,
        state       TEXT DEFAULT 'active'
      );
      CREATE TABLE IF NOT EXISTS messages (
        id          TEXT PRIMARY KEY,
        session_id  TEXT NOT NULL REFERENCES sessions(id),
        role        TEXT NOT NULL,
        content     TEXT NOT NULL,
        ts          TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id, ts);

      CREATE TABLE IF NOT EXISTS tool_calls (
        id           TEXT PRIMARY KEY,
        session_id   TEXT,
        tool         TEXT NOT NULL,
        params_json  TEXT NOT NULL,
        result_json  TEXT NOT NULL,
        tier         TEXT NOT NULL,
        modality     TEXT NOT NULL,
        outcome      TEXT NOT NULL,
        confidence   REAL,
        source_trust TEXT,
        ts           TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_tool_calls_session ON tool_calls(session_id, ts);

      CREATE TRIGGER IF NOT EXISTS tool_calls_no_update
        BEFORE UPDATE ON tool_calls
        BEGIN SELECT RAISE(ABORT, 'tool_calls is append-only (§8): UPDATE is forbidden'); END;
      CREATE TRIGGER IF NOT EXISTS tool_calls_no_delete
        BEFORE DELETE ON tool_calls
        BEGIN SELECT RAISE(ABORT, 'tool_calls is append-only (§8): DELETE is forbidden'); END;

      CREATE TABLE IF NOT EXISTS snapshots (
        id            TEXT PRIMARY KEY,
        tool_call_id  TEXT,
        kind          TEXT NOT NULL,
        ref           TEXT NOT NULL,
        created_at    TEXT NOT NULL,
        restored_at   TEXT,
        expires_at    TEXT
      );

      CREATE TABLE IF NOT EXISTS cost_ledger (
        id           TEXT PRIMARY KEY,
        session_id   TEXT,
        day          TEXT NOT NULL,
        tokens       INTEGER NOT NULL,
        cost         REAL NOT NULL,
        model        TEXT,
        ts           TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_cost_ledger_day ON cost_ledger(day);
      CREATE INDEX IF NOT EXISTS idx_cost_ledger_session ON cost_ledger(session_id);

      CREATE TABLE IF NOT EXISTS sensor_state (
        sensor      TEXT PRIMARY KEY,
        muted       INTEGER NOT NULL,
        updated_at  TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS stars (
        id           TEXT PRIMARY KEY,
        sky_id       TEXT NOT NULL REFERENCES sessions(id),
        kind         TEXT NOT NULL,
        name_latin   TEXT NOT NULL,
        name_arabic  TEXT NOT NULL,
        title        TEXT,
        state        TEXT NOT NULL,
        revision     INTEGER NOT NULL,
        payload_json TEXT,
        created_at   TEXT NOT NULL,
        updated_at   TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_stars_sky ON stars(sky_id);

      CREATE TABLE IF NOT EXISTS devices (
        id            TEXT PRIMARY KEY,
        name          TEXT,
        device_class  TEXT NOT NULL,
        sensors_json  TEXT NOT NULL,
        fidelity_mode TEXT,
        fidelity_tier TEXT,
        last_sky_id   TEXT,
        last_seen     TEXT NOT NULL
      );
    `);

    for (const col of ["language TEXT", "direction TEXT"]) {
      try {
        this.db.exec(`ALTER TABLE sessions ADD COLUMN ${col}`);
      } catch {
        /* column already present */
      }
    }
  }

  close(): void {
    try {
      this.db.close();
    } catch {
      // ignore
    }
  }

  // --- Session / Sky ---
  createSky(sky: SkyMeta): void {
    this.db
      .prepare("INSERT OR REPLACE INTO sessions (id, created_at, device_id, model, state) VALUES (?, ?, ?, ?, ?)")
      .run(sky.id, sky.createdAt, sky.deviceId ?? null, sky.model ?? null, sky.state);
  }

  getSky(id: string): SkyMeta | null {
    const row = this.db.prepare("SELECT * FROM sessions WHERE id = ?").get(id) as Record<string, unknown> | undefined;
    if (!row) return null;
    return this.rowToSkyMeta(row);
  }

  updateSkyLanguage(id: string, language: string, direction: "rtl" | "ltr"): void {
    this.db.prepare("UPDATE sessions SET language = ?, direction = ? WHERE id = ?").run(language, direction, id);
  }

  updateSkyModel(id: string, modelId: string | null): void {
    this.db.prepare("UPDATE sessions SET model = ? WHERE id = ?").run(modelId, id);
  }

  getLatestActiveSky(): SkyMeta | null {
    const row = this.db
      .prepare("SELECT * FROM sessions WHERE state = 'active' ORDER BY created_at DESC LIMIT 1")
      .get() as Record<string, unknown> | undefined;
    if (!row) return null;
    return this.rowToSkyMeta(row);
  }

  listSkies(): SkyMeta[] {
    const rows = this.db.prepare("SELECT * FROM sessions ORDER BY created_at DESC").all() as Record<string, unknown>[];
    return rows.map((r) => this.rowToSkyMeta(r));
  }

  deleteSky(id: string): void {
    this.db.prepare("DELETE FROM stars WHERE sky_id = ?").run(id);
    this.db.prepare("DELETE FROM messages WHERE session_id = ?").run(id);
    this.db.prepare("DELETE FROM sessions WHERE id = ?").run(id);
  }

  archiveSky(id: string): void {
    this.db.prepare("UPDATE sessions SET state = ? WHERE id = ?").run("archived", id);
  }

  appendMessage(id: string, skyId: string, role: string, content: string, ts: string): void {
    this.db.prepare("INSERT INTO messages (id, session_id, role, content, ts) VALUES (?, ?, ?, ?, ?)").run(id, skyId, role, content, ts);
  }

  getContext(skyId: string, limit: number): { role: string; content: string }[] {
    const rows = this.db
      .prepare("SELECT role, content FROM messages WHERE session_id = ? ORDER BY ts DESC LIMIT ?")
      .all(skyId, limit) as { role: string; content: string }[];
    return rows.reverse().map((r) => ({ role: r.role, content: r.content }));
  }

  private rowToSkyMeta(row: Record<string, unknown>): SkyMeta {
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

  // --- Stars ---
  createStar(id: string, skyId: string, kind: string, nameLatin: string, nameArabic: string, title: string | null, state: string, revision: number, payloadJson: string | null, createdAt: string, updatedAt: string): void {
    this.db
      .prepare(
        "INSERT INTO stars (id, sky_id, kind, name_latin, name_arabic, title, state, revision, payload_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(id, skyId, kind, nameLatin, nameArabic, title, state, revision, payloadJson, createdAt, updatedAt);
  }

  getStar(id: string): Record<string, unknown> | undefined {
    return this.db.prepare("SELECT * FROM stars WHERE id = ?").get(id) as Record<string, unknown> | undefined;
  }

  listStars(skyId: string): Record<string, unknown>[] {
    return this.db.prepare("SELECT * FROM stars WHERE sky_id = ? ORDER BY created_at").all(skyId) as Record<string, unknown>[];
  }

  deleteStar(id: string, skyId: string): void {
    this.db.prepare("DELETE FROM stars WHERE id = ? AND sky_id = ?").run(id, skyId);
  }

  updateStar(id: string, state: string, revision: number, payloadJson: string | null, title: string | null, updatedAt: string): void {
    this.db
      .prepare("UPDATE stars SET state = ?, revision = ?, payload_json = ?, title = ?, updated_at = ? WHERE id = ?")
      .run(state, revision, payloadJson, title, updatedAt, id);
  }

  // --- Devices ---
  upsertDevice(rec: { id: string; name?: string | null; deviceClass: string; sensorsJson: string; fidelityMode?: string | null; fidelityTier?: string | null; lastSkyId?: string | null; lastSeen: string }): void {
    this.db
      .prepare(
        `INSERT INTO devices (id, name, device_class, sensors_json, fidelity_mode, fidelity_tier, last_sky_id, last_seen)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name=excluded.name, device_class=excluded.device_class, sensors_json=excluded.sensors_json,
           fidelity_mode=excluded.fidelity_mode, fidelity_tier=excluded.fidelity_tier,
           last_sky_id=excluded.last_sky_id, last_seen=excluded.last_seen`
      )
      .run(rec.id, rec.name ?? null, rec.deviceClass, rec.sensorsJson, rec.fidelityMode ?? null, rec.fidelityTier ?? null, rec.lastSkyId ?? null, rec.lastSeen);
  }

  getDevice(id: string): Record<string, unknown> | undefined {
    return this.db.prepare("SELECT * FROM devices WHERE id = ?").get(id) as Record<string, unknown> | undefined;
  }

  listDevices(): Record<string, unknown>[] {
    return this.db.prepare("SELECT * FROM devices ORDER BY last_seen DESC").all() as Record<string, unknown>[];
  }

  // --- Audit ---
  recordToolCall(id: string, sessionId: string | null, tool: string, paramsJson: string, resultJson: string, tier: string, modality: string, outcome: string, confidence: number | null, sourceTrust: string, ts: string): void {
    this.db
      .prepare(
        `INSERT INTO tool_calls
           (id, session_id, tool, params_json, result_json, tier, modality, outcome, confidence, source_trust, ts)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, sessionId, tool, paramsJson, resultJson, tier, modality, outcome, confidence, sourceTrust, ts);
  }

  listToolCalls(sessionId?: string, limit = 200): Record<string, unknown>[] {
    if (sessionId) {
      return this.db.prepare("SELECT * FROM tool_calls WHERE session_id = ? ORDER BY ts DESC, rowid DESC LIMIT ?").all(sessionId, limit) as Record<string, unknown>[];
    }
    return this.db.prepare("SELECT * FROM tool_calls ORDER BY ts DESC, rowid DESC LIMIT ?").all(limit) as Record<string, unknown>[];
  }

  countToolCalls(): number {
    const row = this.db.prepare("SELECT COUNT(*) AS n FROM tool_calls").get() as { n: number };
    return row.n;
  }

  // --- Sensors ---
  getSensorMuted(sensor: string): boolean {
    const row = this.db.prepare("SELECT muted FROM sensor_state WHERE sensor = ?").get(sensor) as { muted: number } | undefined;
    return row?.muted === 1;
  }

  setSensorMuted(sensor: string, muted: boolean, updatedAt: string): void {
    this.db
      .prepare("INSERT INTO sensor_state (sensor, muted, updated_at) VALUES (?, ?, ?) ON CONFLICT(sensor) DO UPDATE SET muted=excluded.muted, updated_at=excluded.updated_at")
      .run(sensor, muted ? 1 : 0, updatedAt);
  }

  // --- Cost ---
  recordCost(id: string, sessionId: string | null, day: string, tokens: number, cost: number, model: string | null, ts: string): void {
    this.db
      .prepare("INSERT INTO cost_ledger (id, session_id, day, tokens, cost, model, ts) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(id, sessionId, day, tokens, cost, model, ts);
  }

  getCostForSession(sessionId: string): number {
    const row = this.db.prepare("SELECT COALESCE(SUM(cost),0) AS c FROM cost_ledger WHERE session_id = ?").get(sessionId) as { c: number };
    return row.c;
  }

  getCostForDay(day: string): number {
    const row = this.db.prepare("SELECT COALESCE(SUM(cost),0) AS c FROM cost_ledger WHERE day = ?").get(day) as { c: number };
    return row.c;
  }

  // --- Snapshots ---
  recordSnapshot(id: string, toolCallId: string | null, kind: string, refJson: string, createdAt: string, expiresAt: string | null): void {
    this.db
      .prepare("INSERT INTO snapshots (id, tool_call_id, kind, ref, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(id, toolCallId, kind, refJson, createdAt, expiresAt);
  }

  getSnapshot(id: string): Record<string, unknown> | undefined {
    return this.db.prepare("SELECT * FROM snapshots WHERE id = ?").get(id) as Record<string, unknown> | undefined;
  }

  markSnapshotRestored(id: string, restoredAt: string): void {
    this.db.prepare("UPDATE snapshots SET restored_at = ? WHERE id = ?").run(restoredAt, id);
  }
}
