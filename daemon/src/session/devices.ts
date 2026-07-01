// Per-device profile registry (§10.1, §18.4). A device advertises its class + sensors on
// every "hello"; the daemon persists that here so a returning device (or a second device
// joining the same sky) is recognized without re-negotiating from scratch.
import type { DatabaseSync } from "node:sqlite";

export type DeviceClass = "linux-desktop" | "other-desktop" | "mobile";
export type FidelityMode = "auto" | "low" | "medium" | "high" | "ultra";

export interface DeviceRecord {
  id: string;
  name?: string;
  deviceClass: DeviceClass;
  sensors: string[];
  fidelityMode?: FidelityMode;
  fidelityTier?: FidelityMode;
  lastSkyId?: string;
  lastSeen: string;
}

export class DeviceStore {
  constructor(private db: DatabaseSync) {}

  upsert(rec: {
    id: string;
    name?: string;
    deviceClass: DeviceClass;
    sensors: string[];
    fidelityMode?: FidelityMode;
    fidelityTier?: FidelityMode;
    lastSkyId?: string;
  }): DeviceRecord {
    const now = new Date().toISOString();
    const existing = this.get(rec.id);
    const merged = {
      name: rec.name ?? existing?.name,
      fidelityMode: rec.fidelityMode ?? existing?.fidelityMode,
      fidelityTier: rec.fidelityTier ?? existing?.fidelityTier,
      lastSkyId: rec.lastSkyId ?? existing?.lastSkyId,
    };
    this.db
      .prepare(
        `INSERT INTO devices (id, name, device_class, sensors_json, fidelity_mode, fidelity_tier, last_sky_id, last_seen)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name=excluded.name, device_class=excluded.device_class, sensors_json=excluded.sensors_json,
           fidelity_mode=excluded.fidelity_mode, fidelity_tier=excluded.fidelity_tier,
           last_sky_id=excluded.last_sky_id, last_seen=excluded.last_seen`,
      )
      .run(
        rec.id,
        merged.name ?? null,
        rec.deviceClass,
        JSON.stringify(rec.sensors),
        merged.fidelityMode ?? null,
        merged.fidelityTier ?? null,
        merged.lastSkyId ?? null,
        now,
      );
    return this.get(rec.id)!;
  }

  get(id: string): DeviceRecord | null {
    const row = this.db.prepare("SELECT * FROM devices WHERE id = ?").get(id) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      id: String(row.id),
      name: row.name ? String(row.name) : undefined,
      deviceClass: row.device_class as DeviceClass,
      sensors: JSON.parse(String(row.sensors_json ?? "[]")),
      fidelityMode: row.fidelity_mode ? (row.fidelity_mode as FidelityMode) : undefined,
      fidelityTier: row.fidelity_tier ? (row.fidelity_tier as FidelityMode) : undefined,
      lastSkyId: row.last_sky_id ? String(row.last_sky_id) : undefined,
      lastSeen: String(row.last_seen),
    };
  }

  list(): DeviceRecord[] {
    const rows = this.db.prepare("SELECT * FROM devices ORDER BY last_seen DESC").all() as Record<string, unknown>[];
    return rows.map((row) => ({
      id: String(row.id),
      name: row.name ? String(row.name) : undefined,
      deviceClass: row.device_class as DeviceClass,
      sensors: JSON.parse(String(row.sensors_json ?? "[]")),
      fidelityMode: row.fidelity_mode ? (row.fidelity_mode as FidelityMode) : undefined,
      fidelityTier: row.fidelity_tier ? (row.fidelity_tier as FidelityMode) : undefined,
      lastSkyId: row.last_sky_id ? String(row.last_sky_id) : undefined,
      lastSeen: String(row.last_seen),
    }));
  }
}
