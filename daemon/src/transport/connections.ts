// The device/session connection registry (§10 P4). Tracks which WebSocket belongs to which
// device and sky, so the transport can: route a confirmation prompt to the right device(s),
// relay WebRTC signaling between two devices, and fan out a sensor stream to peers on the
// same sky. This is pure in-memory bookkeeping — persistence is the `devices` table (§18.4).
import type { StreamEvent } from "@thuraya/shared";
import type { DeviceClass } from "../session/devices.ts";
import type { ConfirmationDecision } from "../permission/confirm.ts";
import type { IDaemonTransport } from "./types.ts";

export interface ConnectedDevice {
  deviceId: string;
  deviceClass: DeviceClass;
  sensors: string[];
  skyId: string;
  connectionId: string;
  connectedAt: string;
}

interface PendingConfirm {
  resolve: (d: ConfirmationDecision | null) => void;
  timer: ReturnType<typeof setTimeout>;
}

/** A user's answer to an in-flight elicitation (Phase 2 — the model's clarifying question). */
export interface ElicitDecision {
  answer: string;
  modality?: "text" | "voice" | "tap";
}

interface PendingElicit {
  resolve: (d: ElicitDecision | null) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class ConnectionHub {
  private devices = new Map<string, ConnectedDevice>();
  private pending = new Map<string, PendingConfirm>();
  private pendingElicits = new Map<string, PendingElicit>();

  private transport?: IDaemonTransport;

  setTransport(transport: IDaemonTransport) {
    this.transport = transport;
  }

  register(device: ConnectedDevice): void {
    this.devices.set(device.deviceId, device);
  }

  unregister(deviceId: string): void {
    this.devices.delete(deviceId);
  }

  get(deviceId: string): ConnectedDevice | undefined {
    return this.devices.get(deviceId);
  }

  all(): ConnectedDevice[] {
    return [...this.devices.values()];
  }

  /** Devices currently attached to a sky. `null` sky = every connected device (global). */
  forSky(skyId: string | null): ConnectedDevice[] {
    if (skyId === null) return this.all();
    return this.all().filter((d) => d.skyId === skyId);
  }

  hasAnyForSky(skyId: string | null): boolean {
    return this.forSky(skyId).length > 0;
  }

  private sendRaw(connectionId: string, obj: unknown): void {
    this.transport?.send(connectionId, obj);
  }

  sendEvent(deviceId: string, event: StreamEvent): boolean {
    const d = this.devices.get(deviceId);
    if (!d) return false;
    this.sendRaw(d.connectionId, event);
    return true;
  }

  /** Fan out a StreamEvent to every device on `skyId` (or all devices if null), optionally
   *  skipping the sender. Returns how many devices received it. */
  broadcastToSky(skyId: string | null, event: StreamEvent, exceptDeviceId?: string): number {
    let n = 0;
    for (const d of this.forSky(skyId)) {
      if (d.deviceId === exceptDeviceId) continue;
      this.sendRaw(d.connectionId, event);
      n++;
    }
    return n;
  }

  /** Relay a WebRTC signaling payload (offer/answer/ice) — to one device if `toDeviceId` is
   *  given, else to every other device on the same sky (loopback pairing, §17.1 P4). */
  relaySignal(fromDeviceId: string, toDeviceId: string | undefined, skyId: string, payload: unknown): number {
    const frame = { type: "webrtc-signal", from: fromDeviceId, payload };
    if (toDeviceId) {
      const d = this.devices.get(toDeviceId);
      if (!d) return 0;
      this.sendRaw(d.connectionId, frame);
      return 1;
    }
    let n = 0;
    for (const d of this.forSky(skyId)) {
      if (d.deviceId === fromDeviceId) continue;
      this.sendRaw(d.connectionId, frame);
      n++;
    }
    return n;
  }

  /** Await a client's answer to a confirmation request; resolves null on timeout. */
  waitForConfirm(requestId: string, timeoutMs: number): Promise<ConfirmationDecision | null> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        resolve(null);
      }, timeoutMs);
      this.pending.set(requestId, { resolve, timer });
    });
  }

  /** Called by the transport when a `confirm-response` frame arrives. */
  resolveConfirm(requestId: string, decision: ConfirmationDecision): boolean {
    const p = this.pending.get(requestId);
    if (!p) return false;
    clearTimeout(p.timer);
    this.pending.delete(requestId);
    p.resolve(decision);
    return true;
  }

  /** Await the user's answer to an elicitation (Phase 2); resolves null on timeout. */
  waitForElicit(requestId: string, timeoutMs: number): Promise<ElicitDecision | null> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pendingElicits.delete(requestId);
        resolve(null);
      }, timeoutMs);
      this.pendingElicits.set(requestId, { resolve, timer });
    });
  }

  /** Called by the transport when an `elicit-response` frame arrives. */
  resolveElicit(requestId: string, decision: ElicitDecision): boolean {
    const p = this.pendingElicits.get(requestId);
    if (!p) return false;
    clearTimeout(p.timer);
    this.pendingElicits.delete(requestId);
    p.resolve(decision);
    return true;
  }
}
