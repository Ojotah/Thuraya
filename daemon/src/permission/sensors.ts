// Sensor-privacy gate (§9). A hard mute for camera/mic that TRULY disables emission — not a
// flag the pipeline politely ignores, but a gate the capture source must pass through, so a
// muted sensor emits NOTHING. Mute state is persisted (survives daemon restart) and config
// `sensors.camera/mic: "off"` is an additional hard block that a runtime unmute cannot override.
//
// Real sensors are P7/P8. Here the enforcement layer + persisted state are built now; the
// verify harness drives it with a SimulatedSensorSource to prove muted → no emission.
import type { DatabaseSync } from "node:sqlite";
import type { ThurayaConfig } from "@thuraya/shared";

export type Sensor = "camera" | "mic";

export interface CaptureRecord {
  sensor: Sensor;
  ts: string;
  note: string;
}

export class SensorGate {
  /** In-memory log of announced captures — "no silent capture" (§9): every emission is visible. */
  private captures: CaptureRecord[] = [];

  constructor(
    private db: DatabaseSync,
    private config: ThurayaConfig,
    private onAnnounce: (rec: CaptureRecord) => void = () => {},
  ) {}

  /** Config-level hard block: `sensors.camera:"off"` / `sensors.mic:"off"` means never on. */
  private configDisabled(sensor: Sensor): boolean {
    if (sensor === "camera") return this.config.sensors.camera === "off";
    return this.config.sensors.mic === "off";
  }

  /** Effective mute = persisted runtime mute OR config-disabled. Fails safe toward muted. */
  isMuted(sensor: Sensor): boolean {
    if (this.configDisabled(sensor)) return true;
    const row = this.db.prepare("SELECT muted FROM sensor_state WHERE sensor = ?").get(sensor) as
      | { muted: number }
      | undefined;
    return row ? row.muted === 1 : false;
  }

  /** Hard-mute a sensor. Persisted immediately so it survives a restart. */
  mute(sensor: Sensor): void {
    this.setMuted(sensor, true);
  }

  /** Un-mute a sensor at runtime. Has no effect if config has the sensor hard-off. */
  unmute(sensor: Sensor): void {
    this.setMuted(sensor, false);
  }

  private setMuted(sensor: Sensor, muted: boolean): void {
    this.db
      .prepare(
        `INSERT INTO sensor_state (sensor, muted, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(sensor) DO UPDATE SET muted = excluded.muted, updated_at = excluded.updated_at`,
      )
      .run(sensor, muted ? 1 : 0, new Date().toISOString());
  }

  /**
   * The ONLY sanctioned path a captured frame/sample may take. Returns false (drops the
   * capture, emits nothing, announces nothing) when the sensor is muted. When it passes,
   * the capture is announced and logged — enforcing "no silent capture" (§9).
   */
  gateCapture(sensor: Sensor, note = "frame captured"): boolean {
    if (this.isMuted(sensor)) return false;
    const rec: CaptureRecord = { sensor, ts: new Date().toISOString(), note };
    this.captures.push(rec);
    this.onAnnounce(rec);
    return true;
  }

  captureLog(): CaptureRecord[] {
    return [...this.captures];
  }
}

/**
 * A stand-in sensor event source (real capture is P7/P8). It only ever emits through the gate,
 * so muting it truly stops emission at the source rather than downstream. `tick()` returns the
 * frame if it was emitted, or null if the gate dropped it (muted).
 */
export class SimulatedSensorSource<T = unknown> {
  emitted: T[] = [];

  constructor(
    private gate: SensorGate,
    private sensor: Sensor,
    private onEmit: (frame: T) => void = () => {},
  ) {}

  /** Produce one frame. If the sensor is muted, nothing is emitted and null is returned. */
  tick(frame: T, note = "frame captured"): T | null {
    if (!this.gate.gateCapture(this.sensor, note)) return null;
    this.emitted.push(frame);
    this.onEmit(frame);
    return frame;
  }
}
