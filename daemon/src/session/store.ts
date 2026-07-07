// SQLite-backed session store (§18.4, §13.5). Uses Node 22's built-in node:sqlite.
// No external DB service; default path is ~/.local/share/thuraya/thuraya.db.
//
// Phase 2 adds the security-engine tables from the §18.4 data model:
//   tool_calls  — the append-only AUDIT LOG (§8); UPDATE/DELETE blocked by triggers.
//   snapshots   — undo/restore points taken before destructive filesystem actions (§8).
//   cost_ledger — per-sky / per-day spend for the cost governor (§13.7).
//   sensor_state— persisted hard-mute state for camera/mic (§9), survives restart.
import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { homedir } from "node:os";
import { resolve } from "node:path";

export const DEFAULT_DB_PATH = resolve(homedir(), ".local/share/thuraya/thuraya.db");

export function openDb(path = DEFAULT_DB_PATH): DatabaseSync {
  if (!existsSync(dirname(path))) mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  initSchema(db);
  return db;
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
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

    -- Append-only audit log (§8, §18.4). Every tool call — Node or MCP, every tier,
    -- every modality — is recorded here. session_id is nullable (some calls have no sky).
    CREATE TABLE IF NOT EXISTS tool_calls (
      id           TEXT PRIMARY KEY,
      session_id   TEXT,
      tool         TEXT NOT NULL,
      params_json  TEXT NOT NULL,
      result_json  TEXT NOT NULL,
      tier         TEXT NOT NULL,
      modality     TEXT NOT NULL,
      outcome      TEXT NOT NULL,          -- executed | blocked | undone
      confidence   REAL,                    -- confirm confidence, when a gate applied (§4.3)
      source_trust TEXT,                    -- trusted | untrusted (prompt-injection provenance, §8)
      ts           TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_tool_calls_session ON tool_calls(session_id, ts);

    -- APPEND-ONLY enforcement: the audit trail cannot be rewritten or erased in place.
    CREATE TRIGGER IF NOT EXISTS tool_calls_no_update
      BEFORE UPDATE ON tool_calls
      BEGIN SELECT RAISE(ABORT, 'tool_calls is append-only (§8): UPDATE is forbidden'); END;
    CREATE TRIGGER IF NOT EXISTS tool_calls_no_delete
      BEFORE DELETE ON tool_calls
      BEGIN SELECT RAISE(ABORT, 'tool_calls is append-only (§8): DELETE is forbidden'); END;

    -- Undo/restore points (§8, §18.4). Written before a destructive filesystem action.
    CREATE TABLE IF NOT EXISTS snapshots (
      id            TEXT PRIMARY KEY,
      tool_call_id  TEXT,
      kind          TEXT NOT NULL,          -- btrfs | timeshift | copy
      ref           TEXT NOT NULL,          -- JSON: backend-specific restore info
      created_at    TEXT NOT NULL,
      restored_at   TEXT,
      expires_at    TEXT
    );

    -- Cost governor ledger (§13.7). One row per gated/recorded model call.
    CREATE TABLE IF NOT EXISTS cost_ledger (
      id           TEXT PRIMARY KEY,
      session_id   TEXT,
      day          TEXT NOT NULL,           -- YYYY-MM-DD (local)
      tokens       INTEGER NOT NULL,
      cost         REAL NOT NULL,
      model        TEXT,
      ts           TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_cost_ledger_day ON cost_ledger(day);
    CREATE INDEX IF NOT EXISTS idx_cost_ledger_session ON cost_ledger(session_id);

    -- Sensor hard-mute state (§9). Persists across daemon restarts.
    CREATE TABLE IF NOT EXISTS sensor_state (
      sensor      TEXT PRIMARY KEY,         -- camera | mic
      muted       INTEGER NOT NULL,         -- 1 = hard-muted (pipeline truly off)
      updated_at  TEXT NOT NULL
    );

    -- Stars (Phase 1 star-lifecycle contract). One row per star instance, scoped to its sky —
    -- the sky is the isolation unit: no query in the turn path ever reads across skies.
    CREATE TABLE IF NOT EXISTS stars (
      id           TEXT PRIMARY KEY,
      sky_id       TEXT NOT NULL REFERENCES sessions(id),
      kind         TEXT NOT NULL,          -- frozen star-kind catalog (star-event.schema.json)
      name_latin   TEXT NOT NULL,          -- instance name, assigned at birth, stable for life
      name_arabic  TEXT NOT NULL,
      title        TEXT,
      state        TEXT NOT NULL,          -- open | closed | collapsed
      revision     INTEGER NOT NULL,
      payload_json TEXT,                   -- structured data, NO markup (contract invariant)
      created_at   TEXT NOT NULL,
      updated_at   TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_stars_sky ON stars(sky_id);

    -- Per-device capability + profile record (§10.1, §18.4). Upserted on every "hello".
    CREATE TABLE IF NOT EXISTS devices (
      id            TEXT PRIMARY KEY,
      name          TEXT,
      device_class  TEXT NOT NULL,          -- linux-desktop | other-desktop | mobile
      sensors_json  TEXT NOT NULL,          -- advertised sensor list, e.g. ["camera","mic"]
      fidelity_mode TEXT,                   -- auto | low | medium | high | ultra (user pin, or auto)
      fidelity_tier TEXT,                   -- last resolved tier, for Auto mode
      last_sky_id   TEXT,                   -- most recent sky this device attached to
      last_seen     TEXT NOT NULL
    );
  `);

  // Phase 2 (additive migration): the last detected request language + arrangement
  // direction per sky, so a resuming client restores its star arrangement (§1.4).
  // ALTER TABLE because CREATE TABLE IF NOT EXISTS never retrofits columns on an
  // existing database; adding a column that already exists is the no-op branch.
  for (const col of ["language TEXT", "direction TEXT"]) {
    try {
      db.exec(`ALTER TABLE sessions ADD COLUMN ${col}`);
    } catch {
      /* column already present */
    }
  }
}
