// Per-device profile registry (§10.1, §18.4). A device advertises its class + sensors on
// every "hello"; the daemon persists that here so a returning device (or a second device
// joining the same sky) is recognized without re-negotiating from scratch.
import type { IStorageEngine, DeviceRecord, DeviceClass, FidelityMode } from "../storage/types.ts";

export type { DeviceClass, FidelityMode, DeviceRecord };

export class DeviceStore {
  constructor(private storage: IStorageEngine) {}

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
    
    this.storage.upsertDevice({
      id: rec.id,
      name: rec.name,
      deviceClass: rec.deviceClass,
      sensorsJson: JSON.stringify(rec.sensors),
      fidelityMode: rec.fidelityMode,
      fidelityTier: rec.fidelityTier,
      lastSkyId: rec.lastSkyId,
      lastSeen: now,
    });

    return this.get(rec.id)!;
  }

  get(id: string): DeviceRecord | null {
    const row = this.storage.getDevice(id);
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
    const rows = this.storage.listDevices();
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
