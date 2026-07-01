// Append-only audit log (§8, §18.4 `tool_calls`). Every tool call is recorded with its
// timestamp, tool, params, result, tier, and ORIGINATING MODALITY (text/voice/gesture/vision).
// The table's UPDATE/DELETE triggers (see session/store.ts) make it immutable in place — this
// class deliberately exposes no way to rewrite history, only to append and to read.
import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { Tier } from "../tools/registry.ts";
import type { Modality } from "../orchestrator.ts";

export type Outcome = "executed" | "blocked" | "undone";

export interface AuditEntry {
  id: string;
  sessionId: string | null;
  tool: string;
  params: unknown;
  result: unknown;
  tier: Tier;
  modality: Modality;
  outcome: Outcome;
  confidence: number | null;
  sourceTrust: "trusted" | "untrusted";
  ts: string;
}

export interface AuditInput {
  sessionId?: string | null;
  tool: string;
  params: unknown;
  result: unknown;
  tier: Tier;
  modality: Modality;
  outcome: Outcome;
  confidence?: number | null;
  untrusted?: boolean;
}

export class AuditLog {
  constructor(private db: DatabaseSync) {}

  /** Append one immutable audit record. Returns its id. */
  record(input: AuditInput): string {
    const id = `tc-${randomUUID()}`;
    const ts = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO tool_calls
           (id, session_id, tool, params_json, result_json, tier, modality, outcome, confidence, source_trust, ts)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        input.sessionId ?? null,
        input.tool,
        safeJson(input.params),
        safeJson(input.result),
        input.tier,
        input.modality,
        input.outcome,
        input.confidence ?? null,
        input.untrusted ? "untrusted" : "trusted",
        ts,
      );
    return id;
  }

  /** Read the audit trail (most recent first), optionally scoped to a sky. */
  list(sessionId?: string, limit = 200): AuditEntry[] {
    const rows = sessionId
      ? (this.db
          .prepare("SELECT * FROM tool_calls WHERE session_id = ? ORDER BY ts DESC, rowid DESC LIMIT ?")
          .all(sessionId, limit) as Record<string, unknown>[])
      : (this.db
          .prepare("SELECT * FROM tool_calls ORDER BY ts DESC, rowid DESC LIMIT ?")
          .all(limit) as Record<string, unknown>[]);
    return rows.map(rowToEntry);
  }

  count(): number {
    const row = this.db.prepare("SELECT COUNT(*) AS n FROM tool_calls").get() as { n: number };
    return row.n;
  }
}

function safeJson(v: unknown): string {
  try {
    return JSON.stringify(v ?? null);
  } catch {
    return JSON.stringify({ unserializable: String(v) });
  }
}

function rowToEntry(row: Record<string, unknown>): AuditEntry {
  return {
    id: String(row.id),
    sessionId: row.session_id ? String(row.session_id) : null,
    tool: String(row.tool),
    params: parse(row.params_json),
    result: parse(row.result_json),
    tier: String(row.tier) as Tier,
    modality: String(row.modality) as Modality,
    outcome: String(row.outcome) as Outcome,
    confidence: row.confidence == null ? null : Number(row.confidence),
    sourceTrust: (String(row.source_trust) as "trusted" | "untrusted") ?? "trusted",
    ts: String(row.ts),
  };
}

function parse(v: unknown): unknown {
  if (typeof v !== "string") return v;
  try {
    return JSON.parse(v);
  } catch {
    return v;
  }
}
