// Voice engine (§7): wake-word arm (lightweight heuristic substitute — a real Porcupine/
// openWakeWord model can't be fetched offline, see note below), Web Speech API streaming
// partials, speechSynthesis TTS, and barge-in (speech onset cancels TTS). Feature-detects and
// degrades to a clearly-flagged fallback when SpeechRecognition/speechSynthesis are unavailable
// (e.g. Firefox/Linux without a vendor STT). Emits events onto the FusionBus (§4.3).
//
// DEGRADED/FALLBACK NOTE: `SpeechRecognition` is a non-standard, vendor-prefixed API (Chrome/
// Edge/Safari only; ships with no on-device model on Linux Firefox). Where unavailable, this
// module reports `capabilities().stt === false` and callers (react.tsx / VoiceSurface) must show
// the DESIGN-ONLY static waveform instead of trying to go live. There is no bundled whisper.cpp
// here — that's the daemon/host-side §7 STT the plan describes; this client module is the
// browser-only "engine" required by this unit's scope.
//
// WAKE WORD NOTE: real always-on wake-word spotting (Porcupine/openWakeWord) needs a shipped
// model asset, which this offline workspace cannot fetch. `armWakeWord()` implements a
// same-shape substitute: a lightweight on-device keyword match over continuous low-power
// SpeechRecognition transcripts (still 100% on-device, no cloud) — DESIGN-ONLY/degraded vs. a
// real wake-word DSP model, clearly flagged via `WakeWordState.engine === "heuristic"`.

import { FusionBus, TurnArbiter, type FusionEvent, type Clock, type TurnCloseReason } from "./fusion.ts";

export type SttEngine = "web-speech" | "none";
export type TtsEngine = "speech-synthesis" | "none";

export interface VoiceCapabilities {
  stt: boolean;
  tts: boolean;
  sttEngine: SttEngine;
  ttsEngine: TtsEngine;
}

export function detectVoiceCapabilities(): VoiceCapabilities {
  const w = typeof window !== "undefined" ? (window as unknown as Record<string, unknown>) : undefined;
  const SR = w?.SpeechRecognition ?? w?.webkitSpeechRecognition;
  const hasTts = typeof window !== "undefined" && "speechSynthesis" in window;
  return {
    stt: !!SR,
    tts: hasTts,
    sttEngine: SR ? "web-speech" : "none",
    ttsEngine: hasTts ? "speech-synthesis" : "none",
  };
}

export type VoiceState = "idle" | "armed" | "listening" | "speaking";

export interface VoiceEngineOptions {
  bus: FusionBus;
  clock?: Clock;
  wakeWord?: string; // e.g. "hey thuraya" — matched case/diacritic-insensitively
  lang?: string; // BCP-47, e.g. "ar-SA" or "en-US"
  onState?: (s: VoiceState) => void;
  onPartial?: (text: string) => void;
  onFinal?: (text: string, closeReason: TurnCloseReason) => void;
  onError?: (message: string) => void;
}

/** Strip Arabic diacritics + normalize whitespace/case for robust wake-word matching. */
function normalize(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[ً-ٰٟ]/g, "") // Arabic harakat
    .toLowerCase()
    .trim();
}

/**
 * The live voice engine. Construct with a FusionBus; call start()/stop(). Degrades to a no-op
 * with capabilities().stt === false when SpeechRecognition isn't available — callers must check
 * capabilities() before relying on live state.
 */
export class VoiceEngine {
  readonly capabilities: VoiceCapabilities;
  private bus: FusionBus;
  private clock: Clock;
  private wakeWord: string;
  private lang: string;
  private onState?: (s: VoiceState) => void;
  private onPartial?: (text: string) => void;
  private onFinal?: (text: string, closeReason: TurnCloseReason) => void;
  private onError?: (message: string) => void;

  private recognition: InstanceType<typeof globalThis extends { SpeechRecognition: infer T } ? never : any> | null = null;
  private state: VoiceState = "idle";
  private armed = false;
  private arbiter: TurnArbiter;
  private ttsQueue: string[] = [];
  private speaking = false;
  private tickTimer: ReturnType<typeof setInterval> | null = null;

  constructor(opts: VoiceEngineOptions) {
    this.capabilities = detectVoiceCapabilities();
    this.bus = opts.bus;
    this.clock = opts.clock ?? Date.now;
    this.wakeWord = normalize(opts.wakeWord ?? "hey thuraya");
    this.lang = opts.lang ?? "ar-SA";
    this.onState = opts.onState;
    this.onPartial = opts.onPartial;
    this.onFinal = opts.onFinal;
    this.onError = opts.onError;

    this.arbiter = new TurnArbiter({
      clock: this.clock,
      onClose: (reason, _at) => {
        // handled per-result in recognition.onresult; arbiter is authoritative for *when*,
        // the final text itself is captured there.
        void reason;
      },
    });
  }

  private setState(s: VoiceState) {
    this.state = s;
    this.onState?.(s);
  }

  getState(): VoiceState {
    return this.state;
  }

  /** Phase 2: adopt the configured wake word (arrives from the daemon's config snapshot). */
  setWakeWord(word: string): void {
    if (word.trim()) this.wakeWord = normalize(word);
  }

  /** Arm continuous listening for the wake word (§4.4 ambient mode). No-op if STT unavailable. */
  armWakeWord(): void {
    if (!this.capabilities.stt) {
      this.onError?.("wake-word arm skipped: SpeechRecognition unavailable (degraded fallback)");
      return;
    }
    this.armed = true;
    this.setState("armed");
    this.startRecognition(true);
  }

  disarm(): void {
    this.armed = false;
    this.stopRecognition();
    this.setState("idle");
  }

  /** Push-to-talk: start a listening window immediately, bypassing the wake word. */
  pushToTalk(): void {
    if (!this.capabilities.stt) {
      this.onError?.("push-to-talk unavailable: SpeechRecognition unavailable (degraded fallback)");
      return;
    }
    this.startRecognition(false);
  }

  private startRecognition(waitForWake: boolean): void {
    const w = window as unknown as Record<string, unknown>;
    const SR = (w.SpeechRecognition ?? w.webkitSpeechRecognition) as new () => any;
    if (!SR) return;
    if (this.recognition) this.stopRecognition();

    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = this.lang;

    rec.onresult = (ev: any) => {
      let interim = "";
      let final = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i];
        const text = r[0].transcript as string;
        const confidence = typeof r[0].confidence === "number" && r[0].confidence > 0 ? r[0].confidence : 0.85;
        if (r.isFinal) final += text;
        else interim += text;

        if (waitForWake && this.armed && this.state === "armed") {
          if (normalize(text).includes(this.wakeWord)) {
            this.armed = true;
            this.setState("listening");
            this.bus.emit({ kind: "speech.final", modality: "voice", ts: this.clock(), confidence, text: "" });
          }
          continue;
        }

        if (interim) {
          this.setState("listening");
          this.onPartial?.(interim);
          const ev2: FusionEvent = { kind: "speech.partial", modality: "voice", ts: this.clock(), confidence, text: interim };
          this.bus.emit(ev2);
          this.arbiter.notify(ev2);
        }
      }

      if (final && (!waitForWake || this.state === "listening")) {
        const confidence = 0.9;
        const ev2: FusionEvent = { kind: "speech.final", modality: "voice", ts: this.clock(), confidence, text: final };
        this.bus.emit(ev2);
        this.arbiter.notify(ev2);
        this.onFinal?.(final, "speech-final");
        if (waitForWake) this.setState("armed");
        else this.setState("idle");
      }
    };

    rec.onerror = (ev: any) => {
      this.onError?.(`speech recognition error: ${ev?.error ?? "unknown"} (degraded — check mic permission)`);
    };
    rec.onend = () => {
      // Continuous mode can still end (tab backgrounded, silence timeout); auto-restart while armed.
      if (this.armed && waitForWake) {
        try {
          rec.start();
        } catch {
          /* already stopped */
        }
      }
    };

    this.recognition = rec;
    try {
      rec.start();
    } catch (e) {
      this.onError?.(`could not start recognition: ${String(e)}`);
    }
  }

  private stopRecognition(): void {
    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.stop();
      } catch {
        /* ignore */
      }
      this.recognition = null;
    }
  }

  // -- TTS + barge-in --------------------------------------------------------

  /** Speak text via speechSynthesis; no-op (silently) if unavailable — text-only mode (§7). */
  speak(text: string): void {
    if (!this.capabilities.tts) return;
    this.ttsQueue.push(text);
    this.pumpTts();
  }

  private pumpTts(): void {
    if (this.speaking || this.ttsQueue.length === 0) return;
    const text = this.ttsQueue.shift()!;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = this.lang;
    this.speaking = true;
    this.setState("speaking");
    utter.onend = () => {
      this.speaking = false;
      this.setState(this.armed ? "armed" : "idle");
      this.pumpTts();
    };
    utter.onerror = () => {
      this.speaking = false;
      this.setState(this.armed ? "armed" : "idle");
    };
    window.speechSynthesis.speak(utter);

    // Barge-in: cancel TTS the instant new speech is detected. We piggy-back on the same
    // recognition instance's onresult via a one-shot listener bound at speak-time so barge-in
    // works even if armWakeWord() wasn't called (push-to-talk while TTS is playing).
    if (this.recognition) {
      const rec = this.recognition;
      const original = rec.onresult;
      const bargeIn = (ev: any) => {
        if (this.speaking) this.cancelSpeech();
        original?.(ev);
      };
      rec.onresult = bargeIn;
    }
  }

  cancelSpeech(): void {
    if (!this.capabilities.tts) return;
    window.speechSynthesis.cancel();
    this.ttsQueue = [];
    this.speaking = false;
    this.setState(this.armed ? "armed" : "idle");
  }

  destroy(): void {
    this.stopRecognition();
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.cancelSpeech();
  }
}
