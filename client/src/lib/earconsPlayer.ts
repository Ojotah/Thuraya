"use client";
// Phase 5 — the browser player for the earcon plans (client-only; DOM/WebAudio). Keeps the pure
// plan layer (earcons.ts) headless-testable. One shared AudioContext, resumed on first gesture;
// each note is an oscillator with a fast-attack / exponential-decay gain envelope (struck glass).
import { earconPlan, gainForLufs, suppressedInReducedAudio, type EarconName } from "./earcons.ts";

let ctx: AudioContext | null = null;
let criticalTimer: ReturnType<typeof setInterval> | null = null;

function audioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function playEarcon(name: EarconName, opts?: { reducedAudio?: boolean }): void {
  const reduced = opts?.reducedAudio ?? false;
  if (reduced && suppressedInReducedAudio(name)) return;
  const ac = audioCtx();
  if (!ac) return;
  const plan = earconPlan(name);
  const master = gainForLufs(plan.lufs, reduced ? -6 : 0);
  const now = ac.currentTime;
  for (const note of plan.notes) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = note.type;
    osc.frequency.value = note.freq;
    if (note.detune) osc.detune.value = note.detune;
    const start = now + note.startMs / 1000;
    const dur = note.durMs / 1000;
    const peak = master * Math.pow(10, note.gainDb / 20);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }
}

export function startCriticalLoop(opts?: { reducedAudio?: boolean }): void {
  if (criticalTimer) return;
  playEarcon("critical", opts);
  criticalTimer = setInterval(() => playEarcon("critical", opts), 4000);
}
export function stopCriticalLoop(): void {
  if (criticalTimer) { clearInterval(criticalTimer); criticalTimer = null; }
}
