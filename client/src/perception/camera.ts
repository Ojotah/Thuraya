// Camera / vision engine (§5). getUserMedia capture + captureFrame() that hands a still to the
// daemon's vision path over the existing WS chat/tool channel (sendRaw), and an AR overlay
// renderer for detections the model/daemon returns as structured coords+labels (§5.4) — the
// model never draws pixels, this module only draws boxes from data.
//
// Privacy (§9, §4.2): continuous video never leaves the device. Only a deliberately captured
// still is sent, as a data: URL image attached to a chat/tool turn — never a raw streaming
// frame. `cloudVision` must be explicitly enabled by the caller (config/UI toggle) before any
// captured frame is marked eligible for a cloud vision model; when false the daemon is expected
// to route the image through a local/on-device path only. This module does not itself decide
// cloud vs local — it just carries the flag the daemon/model layer already expects (§5.5) — the
// flag is a plain field on the sendRaw payload, so this stays a client-only note, not a policy
// decision made here.

import { FusionBus } from "./fusion.ts";

export interface CameraCapabilities {
  getUserMedia: boolean;
}

export function detectCameraCapabilities(): CameraCapabilities {
  return { getUserMedia: typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia };
}

export interface DetectionBox {
  x: number; // percent 0..100, left
  y: number; // percent 0..100, top
  w: number; // percent 0..100, width
  h: number; // percent 0..100, height
  label: string;
  confidence?: number;
}

export type CameraState = "idle" | "starting" | "live" | "error" | "unavailable";

export interface CameraEngineOptions {
  bus: FusionBus;
  videoEl: HTMLVideoElement;
  /** Explicit opt-in: only when true may a captured frame be tagged eligible for a cloud vision
      model (§9 "no cloud upload of raw streams" — a capture is still user-initiated either way). */
  cloudVision?: boolean;
  onState?: (s: CameraState) => void;
  onError?: (message: string) => void;
}

export class CameraEngine {
  readonly capabilities: CameraCapabilities;
  private bus: FusionBus;
  private videoEl: HTMLVideoElement;
  private stream: MediaStream | null = null;
  private state: CameraState = "idle";
  private cloudVision: boolean;
  private onState?: (s: CameraState) => void;
  private onError?: (message: string) => void;

  constructor(opts: CameraEngineOptions) {
    this.capabilities = detectCameraCapabilities();
    this.bus = opts.bus;
    this.videoEl = opts.videoEl;
    this.cloudVision = opts.cloudVision ?? false;
    this.onState = opts.onState;
    this.onError = opts.onError;
    if (!this.capabilities.getUserMedia) this.setState("unavailable");
  }

  private setState(s: CameraState) {
    this.state = s;
    this.onState?.(s);
  }

  getState(): CameraState {
    return this.state;
  }

  /** Start the live preview. Shows the recording indicator is the caller's (surface's) job —
      this engine only exposes state so the UI can render one, per §9 "no silent capture". */
  async start(): Promise<void> {
    if (!this.capabilities.getUserMedia) {
      this.onError?.("camera unavailable: getUserMedia not supported (degraded — static fallback)");
      return;
    }
    this.setState("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      this.stream = stream;
      this.videoEl.srcObject = stream;
      await this.videoEl.play().catch(() => {});
      this.setState("live");
    } catch (e) {
      this.setState("error");
      this.onError?.(`camera start failed: ${String(e)} (permission denied or no device — degraded fallback)`);
    }
  }

  stop(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.videoEl.srcObject = null;
    this.setState("idle");
  }

  /**
   * Grab a still frame as a data: URL (JPEG) and emit a vision.capture event onto the fusion
   * bus. Returns the payload the caller should sendRaw() to the daemon on the existing chat/
   * tool path — this module does not touch the WS itself (keeps ws.tsx's signature untouched).
   */
  captureFrame(opts?: { targetLabel?: string; confidence?: number }): { frameId: string; dataUrl: string; cloudVision: boolean } | null {
    if (this.state !== "live" || !this.videoEl.videoWidth) {
      this.onError?.("captureFrame called with no live video (degraded — no frame captured)");
      return null;
    }
    const canvas = document.createElement("canvas");
    canvas.width = this.videoEl.videoWidth;
    canvas.height = this.videoEl.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(this.videoEl, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    const frameId = `frame-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    this.bus.emit({
      kind: "vision.capture",
      modality: "vision",
      ts: Date.now(),
      confidence: opts?.confidence ?? 1,
      frameId,
    });
    if (opts?.targetLabel) {
      this.bus.emit({ kind: "gaze.dwell", modality: "vision", ts: Date.now(), confidence: opts.confidence ?? 0.8, target: opts.targetLabel });
    }

    return { frameId, dataUrl, cloudVision: this.cloudVision };
  }

  /** Build the sendRaw() payload for a captured frame, ready for the daemon's chat/tool vision
      path — the caller (react.tsx / CameraArView) is responsible for actually calling sendRaw. */
  static toChatPayload(frame: { frameId: string; dataUrl: string; cloudVision: boolean }, skyId: string | null, text = ""): Record<string, unknown> {
    return {
      type: "chat",
      text,
      modality: "vision",
      skyId,
      images: [{ frameId: frame.frameId, dataUrl: frame.dataUrl }],
      cloudVision: frame.cloudVision,
    };
  }

  /** Feed daemon-returned detections (coords + labels, §5.4) back in for the AR overlay to draw. */
  static applyDetections(bus: FusionBus, frameId: string, detections: DetectionBox[]): void {
    bus.emit({
      kind: "vision.capture",
      modality: "vision",
      ts: Date.now(),
      confidence: 1,
      frameId,
      detections: detections.map((d) => ({ label: d.label, x: d.x, y: d.y, w: d.w, h: d.h })),
    });
  }

  destroy(): void {
    this.stop();
  }
}
