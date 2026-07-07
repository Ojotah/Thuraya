// Phase 5 — earcons: the PURE plan layer of the WebAudio sound vocabulary
// (design/thuraya-tokens.css §EARCONS). "Soft struck-glass + shimmer, never beeps."
// This module is DOM-free and headless — earconPlan / EARCON_SPEC / gainForLufs can be imported
// by the verify harness to assert spec conformance. The browser player lives in earconsPlayer.ts.
// Reduced-audio mode keeps only wake/warn/critical, at −6 dB.

export type EarconName = "wake" | "confirm" | "undo-open" | "warn" | "critical" | "error" | "collapse";
/** Oscillator wave shapes we use — a DOM-free subset of the browser's OscillatorType. */
export type WaveType = "sine" | "triangle" | "sawtooth" | "square";

export interface EarconNote {
  startMs: number;
  freq: number;
  durMs: number;
  gainDb: number; // relative to the earcon's reference level
  type: WaveType;
  detune?: number;
}
export interface EarconPlan {
  durationMs: number;
  lufs: number;
  notes: EarconNote[];
}

// Spec table (durations + target loudness) — the single source the harness checks against.
export const EARCON_SPEC: Record<EarconName, { durationMs: number; lufs: number; reducedAudio: boolean }> = {
  wake: { durationMs: 320, lufs: -14, reducedAudio: true },
  confirm: { durationMs: 180, lufs: -18, reducedAudio: false },
  "undo-open": { durationMs: 420, lufs: -18, reducedAudio: false },
  warn: { durationMs: 600, lufs: -12, reducedAudio: true },
  critical: { durationMs: 800, lufs: -10, reducedAudio: true },
  error: { durationMs: 260, lufs: -14, reducedAudio: false },
  collapse: { durationMs: 320, lufs: -20, reducedAudio: false },
};

// A struck bar's inharmonic partial ratios (glassy, not a pure sine beep).
const PARTIALS = [1, 2.76, 5.4];

/** Build the partials for one struck note at a base frequency. */
function struck(baseFreq: number, startMs: number, durMs: number, gainDb: number, type: WaveType = "sine"): EarconNote[] {
  return PARTIALS.map((ratio, i) => ({
    startMs,
    freq: baseFreq * ratio,
    durMs: durMs * (i === 0 ? 1 : 0.6),
    gainDb: gainDb - i * 8, // higher partials quieter
    type,
  }));
}

/** Shimmer: a short rising/falling pair of detuned highs. */
function shimmer(baseFreq: number, startMs: number, durMs: number, gainDb: number, rising: boolean): EarconNote[] {
  const a = baseFreq;
  const b = baseFreq * (rising ? 1.5 : 0.667);
  return [
    { startMs, freq: a, durMs, gainDb, type: "triangle", detune: 4 },
    { startMs: startMs + durMs * 0.4, freq: b, durMs: durMs * 0.7, gainDb: gainDb - 3, type: "triangle", detune: -4 },
  ];
}

export function earconPlan(name: EarconName): EarconPlan {
  const spec = EARCON_SPEC[name];
  const base: Omit<EarconPlan, "notes"> = { durationMs: spec.durationMs, lufs: spec.lufs };
  switch (name) {
    case "wake": // rising two-note shimmer
      return { ...base, notes: [...struck(660, 0, 180, 0), ...struck(880, 90, 230, -2), ...shimmer(1320, 60, 240, -8, true)] };
    case "confirm": // single warm glass tap
      return { ...base, notes: struck(720, 0, 180, 0, "sine") };
    case "undo-open": // gentle downward arpeggio
      return { ...base, notes: [...struck(880, 0, 200, -2), ...struck(660, 120, 220, -3), ...struck(495, 240, 260, -4)] };
    case "warn": // low bowed swell, minor 2nd
      return { ...base, notes: [{ startMs: 0, freq: 330, durMs: 600, gainDb: 0, type: "triangle" }, { startMs: 40, freq: 349, durMs: 560, gainDb: -4, type: "triangle", detune: 6 }] };
    case "critical": // warn + sub pulse
      return { ...base, notes: [{ startMs: 0, freq: 330, durMs: 800, gainDb: 0, type: "triangle" }, { startMs: 40, freq: 349, durMs: 760, gainDb: -3, type: "triangle", detune: 8 }, { startMs: 0, freq: 110, durMs: 800, gainDb: -6, type: "sine" }] };
    case "error": // cracked-glass damp thud
      return { ...base, notes: [{ startMs: 0, freq: 220, durMs: 260, gainDb: 0, type: "triangle" }, { startMs: 20, freq: 233, durMs: 180, gainDb: -6, type: "sine", detune: 30 }] };
    case "collapse": // reverse shimmer down to a point
      return { ...base, notes: [...shimmer(1100, 0, 260, -2, false), ...struck(440, 180, 140, -6)] };
  }
}

/** Convert the earcon's reference LUFS (with an optional reduced-audio trim) to a linear gain. */
export function gainForLufs(lufs: number, reducedDb = 0): number {
  // Reference: critical (−10 LUFS) ≈ 1.0. Each earcon scaled relative to that, plus per-note dB.
  const rel = lufs - -10; // dB below the loudest earcon
  return Math.min(1, Math.pow(10, (rel + reducedDb) / 20));
}

/** True when this earcon is suppressed in reduced-audio mode (only wake/warn/critical survive). */
export function suppressedInReducedAudio(name: EarconName): boolean {
  return !EARCON_SPEC[name].reducedAudio;
}
