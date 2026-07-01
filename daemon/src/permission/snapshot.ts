// Filesystem snapshot + undo (§8). Before any destructive filesystem action a snapshot is
// taken so a bad call is recoverable in seconds. Reversible writes also snapshot, to back the
// "one-tap undo" the tier table promises.
//
// Capability is detected at RUNTIME (§8 wants btrfs/timeshift "when available"): we probe for
// btrfs/timeshift, but the daemon runs as a non-root --user service (§14) and real btrfs
// snapshots need root + a subvolume, so the OPERATIONAL backend is a reliable copy-based
// versioned backup that works on ANY filesystem without privilege. `detectCapability()`
// reports what the host could support; `snapshot()`/`restore()` always use the safe copy path.
import { randomUUID } from "node:crypto";
import { cpSync, existsSync, rmSync, mkdirSync, statSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import type { DatabaseSync } from "node:sqlite";

export type SnapshotBackend = "btrfs" | "timeshift" | "copy";

export interface SnapshotCapability {
  backend: SnapshotBackend; // the backend actually used for restore
  btrfsAvailable: boolean;
  timeshiftAvailable: boolean;
  note: string;
}

interface StoredEntry {
  originalPath: string;
  storedPath: string | null; // null when the target did not exist at snapshot time
  existed: boolean;
  isDir: boolean;
}

export interface SnapshotHandle {
  token: string;
  snapshotId: string;
  expiresAt: string;
  targets: string[];
}

export interface RestoreResult {
  ok: boolean;
  restored: string[];
  removed: string[];
  error?: string;
}

const SNAPSHOT_TTL_MS = 60 * 60 * 1000; // 1 hour

export class SnapshotManager {
  private storeDir: string;
  private cap: SnapshotCapability;

  constructor(private db: DatabaseSync, storeDir: string) {
    this.storeDir = resolve(storeDir);
    if (!existsSync(this.storeDir)) mkdirSync(this.storeDir, { recursive: true });
    this.cap = detectCapability();
  }

  capability(): SnapshotCapability {
    return this.cap;
  }

  /**
   * Snapshot the given paths BEFORE a mutating action. Non-existent targets are recorded too
   * (so undoing a *creation* can remove the created file). Returns a handle whose `token` is
   * placed on the tool-result envelope's `undo` field.
   */
  snapshot(paths: string[], toolCallId?: string): SnapshotHandle {
    const snapshotId = `snap-${randomUUID()}`;
    const dir = join(this.storeDir, snapshotId);
    mkdirSync(dir, { recursive: true });

    const entries: StoredEntry[] = [];
    let i = 0;
    for (const p of paths) {
      const abs = resolve(p);
      const existed = existsSync(abs);
      let isDir = false;
      let storedPath: string | null = null;
      if (existed) {
        isDir = statSync(abs).isDirectory();
        storedPath = join(dir, `t${i}`);
        cpSync(abs, storedPath, { recursive: true });
      }
      entries.push({ originalPath: abs, storedPath, existed, isDir });
      i++;
    }

    const createdAt = new Date();
    const expiresAt = new Date(createdAt.getTime() + SNAPSHOT_TTL_MS);
    this.db
      .prepare(
        `INSERT INTO snapshots (id, tool_call_id, kind, ref, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(
        snapshotId,
        toolCallId ?? null,
        this.cap.backend,
        JSON.stringify({ entries }),
        createdAt.toISOString(),
        expiresAt.toISOString(),
      );

    return { token: snapshotId, snapshotId, expiresAt: expiresAt.toISOString(), targets: entries.map((e) => e.originalPath) };
  }

  /** Restore a snapshot by its token, reversing the mutation it guarded. */
  restore(token: string): RestoreResult {
    const row = this.db.prepare("SELECT * FROM snapshots WHERE id = ?").get(token) as Record<string, unknown> | undefined;
    if (!row) return { ok: false, restored: [], removed: [], error: `Unknown undo token: ${token}` };
    if (row.restored_at) return { ok: false, restored: [], removed: [], error: "Snapshot already restored" };

    let ref: { entries: StoredEntry[] };
    try {
      ref = JSON.parse(String(row.ref));
    } catch {
      return { ok: false, restored: [], removed: [], error: "Corrupt snapshot ref" };
    }

    const restored: string[] = [];
    const removed: string[] = [];
    for (const e of ref.entries) {
      if (e.existed && e.storedPath && existsSync(e.storedPath)) {
        // Undo a delete/overwrite: put the original content back.
        if (existsSync(e.originalPath)) rmSync(e.originalPath, { recursive: true, force: true });
        mkdirSync(dirname(e.originalPath), { recursive: true });
        cpSync(e.storedPath, e.originalPath, { recursive: true });
        restored.push(e.originalPath);
      } else if (!e.existed) {
        // Undo a creation: the target didn't exist before, so remove what was created.
        if (existsSync(e.originalPath)) {
          rmSync(e.originalPath, { recursive: true, force: true });
          removed.push(e.originalPath);
        }
      }
    }

    this.db.prepare("UPDATE snapshots SET restored_at = ? WHERE id = ?").run(new Date().toISOString(), token);
    return { ok: true, restored, removed };
  }
}

/** Probe the host for snapshot backends. Never throws. */
export function detectCapability(): SnapshotCapability {
  const btrfsAvailable = hasBin("btrfs");
  const timeshiftAvailable = hasBin("timeshift");
  // We intentionally use the copy backend for actual restore: it needs no root and works on
  // any filesystem, so undo is guaranteed regardless of how the host is partitioned (§8).
  const note = btrfsAvailable
    ? "btrfs binary present, but non-root --user service uses copy-based versioned backup for guaranteed, privilege-free undo on any filesystem"
    : "no btrfs/timeshift; using copy-based versioned backup (works on any filesystem)";
  return { backend: "copy", btrfsAvailable, timeshiftAvailable, note };
}

function hasBin(name: string): boolean {
  try {
    execFileSync("sh", ["-c", `command -v ${name}`], { stdio: "ignore", timeout: 3000 });
    return true;
  } catch {
    return false;
  }
}
