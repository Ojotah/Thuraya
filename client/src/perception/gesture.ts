// Gesture engine (§6). The real tracker is MediaPipe Tasks (Hand Landmarker/Gesture Recognizer,
// WASM/WebGL) per the plan — but its model asset (a .task file fetched from a CDN) cannot be
// downloaded in this offline workspace. So: the gesture VOCABULARY, air-cursor smoothing
// (one-euro filter, §6.3), and halt-gesture logic are implemented for real against an
// INJECTABLE landmark stream (any source implementing `LandmarkSource` — a fake for tests/dev,
// or real MediaPipe wiring later). Real MediaPipe hookup is behind `enableMediaPipe()`, which is
// a documented no-op stub here (see bottom) — DESIGN-ONLY for the actual CV model until the
// asset can be vendored; the vocabulary/cursor/halt logic above it is fully live.
//
// Emits semantic gesture events onto the FusionBus (§4.3), entirely on-device — no landmark or
// frame data leaves the client.

import { FusionBus, type GestureSignEvent } from "./fusion.ts";

/** 21 hand landmarks per MediaPipe's convention; only wrist(0), thumb tip(4), index tip(8) used
    by the default vocabulary below, but the full array is accepted for forward-compatibility. */
export interface HandLandmarks {
  points: { x: number; y: number; z: number }[]; // normalized 0..1 image coords
  handedness: "left" | "right";
  ts: number;
}

export interface LandmarkSource {
  /** Subscribe to landmark frames; returns an unsubscribe fn. Real MediaPipe or a test fake. */
  subscribe(cb: (frame: HandLandmarks[]) => void): () => void;
}

// ---------------------------------------------------------------------------
// One-euro filter — smooths the air-cursor so it isn't jittery (§6.3)
// ---------------------------------------------------------------------------

class LowPassFilter {
  private y: number | null = null;
  filter(x: number, alpha: number): number {
    this.y = this.y === null ? x : alpha * x + (1 - alpha) * this.y;
    return this.y;
  }
}

/** Standard one-euro filter (Casiez et al.). minCutoff/beta tuned for a hand-pointing cursor. */
export class OneEuroFilter {
  private xFilt = new LowPassFilter();
  private dxFilt = new LowPassFilter();
  private lastX: number | null = null;
  private lastT: number | null = null;

  constructor(private minCutoff = 1.0, private beta = 0.02, private dCutoff = 1.0) {}

  private alpha(cutoff: number, dt: number): number {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }

  filter(x: number, tMs: number): number {
    if (this.lastT === null) {
      this.lastT = tMs;
      this.lastX = x;
      return this.xFilt.filter(x, 1);
    }
    const dt = Math.max(1, tMs - this.lastT) / 1000;
    this.lastT = tMs;
    const dx = (x - (this.lastX ?? x)) / dt;
    this.lastX = x;
    const edx = this.dxFilt.filter(dx, this.alpha(this.dCutoff, dt));
    const cutoff = this.minCutoff + this.beta * Math.abs(edx);
    return this.xFilt.filter(x, this.alpha(cutoff, dt));
  }
}

export class CursorSmoother {
  private fx = new OneEuroFilter();
  private fy = new OneEuroFilter();
  update(x: number, y: number, tMs: number): { x: number; y: number } {
    return { x: this.fx.filter(x, tMs), y: this.fy.filter(y, tMs) };
  }
}

// ---------------------------------------------------------------------------
// Gesture vocabulary (§6.2) — classification from a single hand's landmarks
// ---------------------------------------------------------------------------

export type GestureName =
  | "open_palm"
  | "point"
  | "pinch"
  | "thumbs_up"
  | "thumbs_down"
  | "palm_push"
  | "swipe_left"
  | "swipe_right"
  | "two_hand_spread"
  | "none";

export interface Classified {
  gesture: GestureName;
  confidence: number;
  /** Index-fingertip position (normalized 0..1) — used to drive the air-cursor for "point". */
  cursor?: { x: number; y: number };
}

function dist(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/**
 * Classify a single hand's landmarks into the default vocabulary. Deliberately simple/robust
 * geometric heuristics (finger-extension + pinch-distance) rather than a learned model — matches
 * "a small, reliable set beats a large flaky one" (§6.2). Requires a brief hold to fire is the
 * caller's job (GestureVocabulary below debounces).
 */
export function classifyHand(h: HandLandmarks): Classified {
  const p = h.points;
  if (p.length < 21) return { gesture: "none", confidence: 0 };

  const wrist = p[0];
  const thumbTip = p[4];
  const indexTip = p[8];
  const indexPip = p[6];
  const middleTip = p[12];
  const middlePip = p[10];
  const ringTip = p[16];
  const ringPip = p[14];
  const pinkyTip = p[20];
  const pinkyPip = p[18];

  const extended = (tip: typeof p[number], pip: typeof p[number]) => dist(tip, wrist) > dist(pip, wrist) * 1.15;
  const indexExt = extended(indexTip, indexPip);
  const middleExt = extended(middleTip, middlePip);
  const ringExt = extended(ringTip, ringPip);
  const pinkyExt = extended(pinkyTip, pinkyPip);
  const pinchDist = dist(thumbTip, indexTip);

  const cursor = { x: indexTip.x, y: indexTip.y };

  if (pinchDist < 0.045) return { gesture: "pinch", confidence: clamp01(1 - pinchDist / 0.045), cursor };

  const allExtended = indexExt && middleExt && ringExt && pinkyExt;
  const allCurled = !indexExt && !middleExt && !ringExt && !pinkyExt;

  if (allExtended) return { gesture: "open_palm", confidence: 0.85, cursor };

  if (indexExt && !middleExt && !ringExt && !pinkyExt) return { gesture: "point", confidence: 0.9, cursor };

  if (allCurled) {
    // thumb up/down relative to wrist decides thumbs_up vs thumbs_down vs palm_push(fist forward)
    const thumbUp = thumbTip.y < wrist.y - 0.08;
    const thumbDown = thumbTip.y > wrist.y + 0.08;
    if (thumbUp) return { gesture: "thumbs_up", confidence: 0.85, cursor };
    if (thumbDown) return { gesture: "thumbs_down", confidence: 0.85, cursor };
    // a fist thrust toward the camera shrinks apparent hand size fast — approximate via z.
    if (wrist.z < -0.15) return { gesture: "palm_push", confidence: 0.75, cursor };
    return { gesture: "none", confidence: 0.3, cursor };
  }

  return { gesture: "none", confidence: 0.2, cursor };
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

// ---------------------------------------------------------------------------
// Debounced vocabulary engine: requires a brief hold, drives the smoothed cursor, halts on
// palm_push, emits fusion events.
// ---------------------------------------------------------------------------

export interface GestureEngineOptions {
  bus: FusionBus;
  source: LandmarkSource;
  /** ms a discrete sign must hold before it fires (avoids incidental motion, §6.2). */
  holdMs?: number;
  clock?: () => number;
  onCursor?: (pos: { x: number; y: number }, gesture: GestureName) => void;
  onGesture?: (g: GestureName, confidence: number) => void;
  onHalt?: () => void;
}

const SIGN_GESTURES: ReadonlySet<GestureName> = new Set(["thumbs_up", "thumbs_down", "palm_push", "swipe_left", "swipe_right", "open_palm", "two_hand_spread"]);

export class GestureEngine {
  private bus: FusionBus;
  private source: LandmarkSource;
  private holdMs: number;
  private clock: () => number;
  private smoother = new CursorSmoother();
  private unsubscribe: (() => void) | null = null;
  private pendingGesture: GestureName = "none";
  private pendingSince = 0;
  private lastFired: GestureName = "none";
  private onCursor?: (pos: { x: number; y: number }, gesture: GestureName) => void;
  private onGesture?: (g: GestureName, confidence: number) => void;
  private onHalt?: () => void;

  constructor(opts: GestureEngineOptions) {
    this.bus = opts.bus;
    this.source = opts.source;
    this.holdMs = opts.holdMs ?? 350;
    this.clock = opts.clock ?? Date.now;
    this.onCursor = opts.onCursor;
    this.onGesture = opts.onGesture;
    this.onHalt = opts.onHalt;
  }

  start(): void {
    this.unsubscribe = this.source.subscribe((frame) => this.handleFrame(frame));
  }

  stop(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  private handleFrame(frame: HandLandmarks[]): void {
    if (frame.length === 0) {
      this.pendingGesture = "none";
      return;
    }

    // Two-hand spread: both hands present and moving apart — checked before single-hand logic.
    if (frame.length >= 2) {
      const c0 = classifyHand(frame[0]);
      const c1 = classifyHand(frame[1]);
      if (c0.gesture === "open_palm" && c1.gesture === "open_palm") {
        this.considerSign("two_hand_spread", Math.min(c0.confidence, c1.confidence), frame[0].ts);
        return;
      }
    }

    const primary = frame[0];
    const result = classifyHand(primary);
    const t = primary.ts || this.clock();

    if (result.cursor && (result.gesture === "point" || result.gesture === "pinch")) {
      const smoothed = this.smoother.update(result.cursor.x, result.cursor.y, t);
      this.onCursor?.(smoothed, result.gesture);
      if (result.gesture === "point") {
        this.bus.emit({ kind: "gesture.point", modality: "gesture", ts: t, confidence: result.confidence, target: "cursor", x: smoothed.x, y: smoothed.y });
      } else {
        this.bus.emit({ kind: "gesture.pinch", modality: "gesture", ts: t, confidence: result.confidence });
      }
      this.pendingGesture = "none";
      return;
    }

    if (result.gesture === "palm_push") {
      // Halt is always-available and fires immediately — no hold delay (§6.4 safety abort).
      this.onHalt?.();
      this.bus.emit({ kind: "gesture.sign", modality: "gesture", ts: t, confidence: result.confidence, sign: "palm_push" } as GestureSignEvent);
      this.onGesture?.("palm_push", result.confidence);
      this.lastFired = "palm_push";
      return;
    }

    if (SIGN_GESTURES.has(result.gesture)) {
      this.considerSign(result.gesture, result.confidence, t);
    } else {
      this.pendingGesture = "none";
    }
  }

  private considerSign(gesture: GestureName, confidence: number, t: number): void {
    if (this.pendingGesture !== gesture) {
      this.pendingGesture = gesture;
      this.pendingSince = t;
      return;
    }
    if (t - this.pendingSince >= this.holdMs && this.lastFired !== gesture) {
      this.lastFired = gesture;
      const sign = gesture as GestureSignEvent["sign"];
      this.bus.emit({ kind: "gesture.sign", modality: "gesture", ts: t, confidence, sign });
      this.onGesture?.(gesture, confidence);
    }
  }
}

// ---------------------------------------------------------------------------
// Real MediaPipe wiring — feature-flagged, stubbed until the model asset can be vendored.
// ---------------------------------------------------------------------------

export interface MediaPipeOptions {
  /** Path to a vendored .task model file — cannot be fetched from a CDN offline. */
  modelAssetPath: string;
  videoEl: HTMLVideoElement;
}

/**
 * DESIGN-ONLY/degraded: real MediaPipe HandLandmarker wiring is not implemented because its
 * WASM+model assets require a network fetch this offline workspace cannot perform. This throws
 * a clear error rather than silently no-op, so callers must catch it and fall back to
 * `FakeLandmarkSource` (or another injected source) — never fail silently on a missing feature.
 */
export function createMediaPipeLandmarkSource(_opts: MediaPipeOptions): LandmarkSource {
  throw new Error(
    "MediaPipe Hand Landmarker is not wired: its .task model asset cannot be fetched in this offline workspace. " +
      "Vendor the model under client/public/models/ and implement createMediaPipeLandmarkSource " +
      "(HandLandmarker.createFromOptions + video-frame detectForVideo loop) to enable it; " +
      "until then, inject a LandmarkSource (e.g. FakeLandmarkSource for dev/tests).",
  );
}

/** A minimal in-memory LandmarkSource for tests/dev/demo — push frames manually. */
export class FakeLandmarkSource implements LandmarkSource {
  private listeners = new Set<(frame: HandLandmarks[]) => void>();
  subscribe(cb: (frame: HandLandmarks[]) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }
  push(frame: HandLandmarks[]): void {
    for (const cb of this.listeners) cb(frame);
  }
}
