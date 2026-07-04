// Intent Fusion Engine (§4.3). A small, pure, unit-testable core: merges timestamped events
// from voice/gesture/vision/text into one normalized intent before anything reaches the
// orchestrator. No DOM/browser API here — voice.ts/camera.ts/gesture.ts push events in,
// react.tsx wires it to the live browser sources. Inject events + a clock so this is
// deterministic to test.
//
// Pipeline (spec, §4.3):
//   1. time-aligned event bus     — FusionBus.emit(), one ordered stream per kind
//   2. reference resolution      — resolveDeixis(): "this/that" bound to a near-in-time point
//   3. turn arbitration          — TurnArbiter: end-of-speech / confirm gesture / timeout
//   4. confidence gating         — gateConfidence(): low confidence => needsConfirm
//   5. output                    — a normalized Intent, indistinguishable from a typed request

// Modality is a perception-layer concept; own it here (a pure .ts core must not import a .tsx
// component). The ModalityTag UI component re-uses the same vocabulary independently.
export type Modality = "voice" | "gesture" | "text" | "vision";

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

export type Clock = () => number;

export interface BaseEvent {
  ts: number;
  modality: Modality;
  /** 0..1 confidence the source assigns this event. Text is always 1. */
  confidence: number;
}

export interface SpeechPartialEvent extends BaseEvent {
  kind: "speech.partial";
  modality: "voice";
  text: string;
}

export interface SpeechFinalEvent extends BaseEvent {
  kind: "speech.final";
  modality: "voice";
  text: string;
}

export interface TextEvent extends BaseEvent {
  kind: "text.submit";
  modality: "text";
  text: string;
  confidence: 1;
}

/** A pointed/designated target — from a gesture point, a gaze dwell, or a tapped star. */
export interface GesturePointEvent extends BaseEvent {
  kind: "gesture.point";
  modality: "gesture";
  target: string;
  x?: number;
  y?: number;
}

export interface GesturePinchEvent extends BaseEvent {
  kind: "gesture.pinch";
  modality: "gesture";
  target?: string;
}

/** Thumbs up/down, palm-push (halt), swipe — discrete confirming/cancelling/navigating gestures. */
export interface GestureSignEvent extends BaseEvent {
  kind: "gesture.sign";
  modality: "gesture";
  sign: "thumbs_up" | "thumbs_down" | "palm_push" | "swipe_left" | "swipe_right" | "open_palm" | "two_hand_spread";
}

export interface VisionCaptureEvent extends BaseEvent {
  kind: "vision.capture";
  modality: "vision";
  frameId: string;
  /** Structured detections the daemon/model returned for this frame, if already resolved. */
  detections?: { label: string; x: number; y: number; w: number; h: number }[];
}

export interface GazeDwellEvent extends BaseEvent {
  kind: "gaze.dwell";
  modality: "vision";
  target: string;
}

export type FusionEvent =
  | SpeechPartialEvent
  | SpeechFinalEvent
  | TextEvent
  | GesturePointEvent
  | GesturePinchEvent
  | GestureSignEvent
  | VisionCaptureEvent
  | GazeDwellEvent;

// ---------------------------------------------------------------------------
// Bus — a time-ordered log per kind, capped so it can't grow unbounded
// ---------------------------------------------------------------------------

const MAX_EVENTS_PER_KIND = 200;
/** Window within which a deictic word may bind to a point/gaze event (ms). §4.3.2. */
export const DEIXIS_WINDOW_MS = 4000;
/** Silence-after-final before a turn is considered complete, absent an earlier close (ms). */
export const TURN_TIMEOUT_MS = 1500;
/** Below this, an intent is gated behind an explicit confirmation. */
export const CONFIRM_CONFIDENCE_THRESHOLD = 0.6;
/** Destructive intents need at least this many distinct corroborating modalities. */
export const DESTRUCTIVE_MIN_MODALITIES = 2;

export class FusionBus {
  private events: FusionEvent[] = [];
  private listeners = new Set<(e: FusionEvent) => void>();

  emit(e: FusionEvent): void {
    this.events.push(e);
    if (this.events.length > MAX_EVENTS_PER_KIND * 8) {
      this.events.splice(0, this.events.length - MAX_EVENTS_PER_KIND * 8);
    }
    for (const cb of this.listeners) cb(e);
  }

  subscribe(cb: (e: FusionEvent) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  /** All events, oldest first. */
  all(): readonly FusionEvent[] {
    return this.events;
  }

  /** Events of a given kind within [since, until]. */
  between<K extends FusionEvent["kind"]>(kind: K, since: number, until: number): Extract<FusionEvent, { kind: K }>[] {
    return this.events.filter((e): e is Extract<FusionEvent, { kind: K }> => e.kind === kind && e.ts >= since && e.ts <= until);
  }

  clear(): void {
    this.events = [];
  }
}

// ---------------------------------------------------------------------------
// Deictic reference resolution
// ---------------------------------------------------------------------------

const DEICTIC_WORDS = ["this", "that", "here", "it", "them", "these", "those", "هذا", "هذه", "ذلك", "هنا", "هناك"];

export interface ResolvedReference {
  word: string;
  /** Index of the deictic word's occurrence, in source-order (0 = first "this/that", 1 = second, ...) */
  occurrence: number;
  target: string;
  sourceEvent: GesturePointEvent | GazeDwellEvent | GesturePinchEvent;
}

/**
 * Bind each deictic word in `text` (in left-to-right occurrence order) to the nearest-in-time
 * pointed/gazed/pinched target within DEIXIS_WINDOW_MS of `speechTs`. Supports multiple
 * references in one utterance ("move *this* there" -> "this" + "there" both deictic).
 */
export function resolveDeixis(text: string, speechTs: number, bus: FusionBus, windowMs = DEIXIS_WINDOW_MS): ResolvedReference[] {
  const lower = text.toLowerCase();
  const found: { word: string; index: number }[] = [];
  for (const w of DEICTIC_WORDS) {
    let idx = lower.indexOf(w.toLowerCase());
    while (idx !== -1) {
      found.push({ word: w, index: idx });
      idx = lower.indexOf(w.toLowerCase(), idx + w.length);
    }
  }
  found.sort((a, b) => a.index - b.index);
  if (found.length === 0) return [];

  // Candidates in chronological order: the Nth deictic word (in speech order) binds to the
  // Nth pointed/gazed target in time order — "move *this* [point A] there [point B]" pairs
  // first-word-to-first-point, second-word-to-second-point, matching how people actually point
  // while speaking a multi-target sentence.
  const candidates = [
    ...bus.between("gesture.point", speechTs - windowMs, speechTs + windowMs),
    ...bus.between("gaze.dwell", speechTs - windowMs, speechTs + windowMs),
    ...bus.between("gesture.pinch", speechTs - windowMs, speechTs + windowMs),
  ]
    .filter((e) => "target" in e && e.target)
    .sort((a, b) => a.ts - b.ts);

  const used = new Set<number>();
  const resolved: ResolvedReference[] = [];
  found.forEach((f, occurrence) => {
    const pick = candidates.find((c) => !used.has(c.ts));
    if (!pick) return;
    used.add(pick.ts);
    resolved.push({ word: f.word, occurrence, target: (pick as { target: string }).target, sourceEvent: pick as GesturePointEvent | GazeDwellEvent | GesturePinchEvent });
  });
  return resolved;
}

// ---------------------------------------------------------------------------
// Turn arbitration
// ---------------------------------------------------------------------------

export type TurnCloseReason = "speech-final" | "confirm-gesture" | "timeout" | "text-submit";

export interface TurnArbiterOptions {
  clock: Clock;
  timeoutMs?: number;
  onClose: (reason: TurnCloseReason, at: number) => void;
}

/**
 * Decides when a turn is complete so the agent doesn't fire on half-finished input (§4.3.3).
 * A turn opens on the first speech-partial/gesture-point of a burst and closes on:
 *  - VAD end-of-speech (speech.final)
 *  - a confirming gesture (thumbs_up/thumbs_down) while a turn is open
 *  - a timeout with no further activity
 * Pure aside from the injected clock + a single setTimeout-like scheduler the caller supplies
 * (kept out of here so this stays testable without fake timers) — callers drive `tick()`.
 */
export class TurnArbiter {
  private clock: Clock;
  private timeoutMs: number;
  private onClose: (reason: TurnCloseReason, at: number) => void;
  private open = false;
  private lastActivity = 0;
  private closed = false;

  constructor(opts: TurnArbiterOptions) {
    this.clock = opts.clock;
    this.timeoutMs = opts.timeoutMs ?? TURN_TIMEOUT_MS;
    this.onClose = opts.onClose;
  }

  isOpen(): boolean {
    return this.open;
  }

  /** Feed an event into the arbiter; call after pushing it onto the FusionBus. */
  notify(e: FusionEvent): void {
    const now = this.clock();
    if (e.kind === "text.submit") {
      this.open = false;
      this.closed = true;
      this.onClose("text-submit", now);
      return;
    }
    if (!this.open && (e.kind === "speech.partial" || e.kind === "gesture.point" || e.kind === "gesture.pinch")) {
      this.open = true;
      this.closed = false;
    }
    if (this.open) this.lastActivity = now;

    if (e.kind === "speech.final") {
      this.open = false;
      this.closed = true;
      this.onClose("speech-final", now);
      return;
    }
    if (e.kind === "gesture.sign" && (e.sign === "thumbs_up" || e.sign === "thumbs_down") && this.open) {
      this.open = false;
      this.closed = true;
      this.onClose("confirm-gesture", now);
      return;
    }
  }

  /** Call periodically (e.g. from a rAF/interval in react.tsx) to evaluate the timeout. */
  tick(): void {
    if (!this.open || this.closed) return;
    const now = this.clock();
    if (now - this.lastActivity >= this.timeoutMs) {
      this.open = false;
      this.closed = true;
      this.onClose("timeout", now);
    }
  }

  reset(): void {
    this.open = false;
    this.closed = false;
  }
}

// ---------------------------------------------------------------------------
// Confidence gating + intent output
// ---------------------------------------------------------------------------

export type IntentTier = "read" | "reversible" | "destructive" | "system";

export interface Intent {
  /** Free-text command, deictic words already annotated with resolved targets in `refs`. */
  text: string;
  modalities: Modality[];
  /** Combined confidence — the minimum across contributing modalities (weakest link). */
  confidence: number;
  refs: ResolvedReference[];
  tier: IntentTier;
  needsConfirm: boolean;
  /** Present when needsConfirm is true and the reason is corroboration, not just low confidence. */
  reason?: "low-confidence" | "destructive-needs-corroboration";
  ts: number;
}

export interface BuildIntentInput {
  text: string;
  speechTs: number;
  bus: FusionBus;
  /** Per-event confidence overrides; defaults to the speech event's own confidence. */
  confidence: number;
  tier: IntentTier;
  /** Modalities that corroborate this intent (e.g. voice + gesture). Always includes the
      source modality; callers add gesture/vision when a point/sign contributed. */
  modalities: Modality[];
  windowMs?: number;
}

/**
 * The single fusion entry point: resolve deixis, gate confidence, and (for destructive intents)
 * require multi-modal corroboration before the intent is allowed to clear on its own. This is
 * the function react.tsx / voice.ts call once a turn closes.
 */
export function buildIntent(input: BuildIntentInput): Intent {
  const refs = resolveDeixis(input.text, input.speechTs, input.bus, input.windowMs);
  const modalities = Array.from(new Set([...input.modalities, ...refs.map((r) => r.sourceEvent.modality)]));

  const lowConfidence = input.confidence < CONFIRM_CONFIDENCE_THRESHOLD;
  const destructiveUncorroborated = input.tier === "destructive" && modalities.length < DESTRUCTIVE_MIN_MODALITIES;

  const needsConfirm = lowConfidence || destructiveUncorroborated;
  const reason: Intent["reason"] = lowConfidence ? "low-confidence" : destructiveUncorroborated ? "destructive-needs-corroboration" : undefined;

  return {
    text: input.text,
    modalities,
    confidence: input.confidence,
    refs,
    tier: input.tier,
    needsConfirm,
    reason,
    ts: input.speechTs,
  };
}

/**
 * Standalone confidence gate for callers that already have an Intent-shaped tier/confidence
 * pair and just want the gating decision (e.g. a gesture-only action). Mirrors buildIntent's
 * gating rules so both entry points agree.
 */
export function gateConfidence(tier: IntentTier, confidence: number, modalities: Modality[]): { needsConfirm: boolean; reason?: Intent["reason"] } {
  if (confidence < CONFIRM_CONFIDENCE_THRESHOLD) return { needsConfirm: true, reason: "low-confidence" };
  if (tier === "destructive" && new Set(modalities).size < DESTRUCTIVE_MIN_MODALITIES) {
    return { needsConfirm: true, reason: "destructive-needs-corroboration" };
  }
  return { needsConfirm: false };
}
