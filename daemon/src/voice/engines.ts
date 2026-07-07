// Config-driven, model-agnostic voice engines (THURAYA-PLAN.md Phase 2).
//
// The whole selection is ONE CONFIG STRING per direction (invariant #1 applied to voice —
// pattern reimplemented in TS from the odysseus-dev stt/tts service architecture, not copied):
//
//   interaction.stt       = "disabled" | "browser" | "endpoint:<providerId>"
//   interaction.ttsEngine = "disabled" | "browser" | "endpoint:<providerId>"
//
//   disabled          — voice off; every call returns null.
//   browser           — the CLIENT captures/speaks with its own Web Speech engines; the daemon
//                       deliberately does nothing (transcribe/synthesize return null). This is
//                       the graceful-degradation floor: no daemon dependency, still hands-free.
//   endpoint:<id>     — an OpenAI-compatible audio server named in the frozen `providers`
//                       registry (POST {baseURL}/audio/transcriptions and /audio/speech).
//                       Point it at localhost (whisper/piper-style servers) for fully OFFLINE
//                       voice, or at a cloud provider — config only, never a code branch.
//
// Plain fetch() — no provider SDK: the model-adapter boundary (model/adapter.ts) stays the
// only SDK importer in the daemon (invariant #1). TTS strips think-tags/markdown first: the
// model's private reasoning is never spoken aloud.
import type { ThurayaConfig } from "@thuraya/shared";
import { stripForSpeech } from "./strip.ts";

type ProviderEntry = { kind?: string; baseURL?: string; apiKeyEnv?: string; name?: string };

export type VoiceEngineKind = "disabled" | "browser" | "endpoint";

export interface VoiceEndpoint {
  kind: VoiceEngineKind;
  providerId?: string;
  baseURL?: string;
  apiKey?: string;
}

export interface Transcript {
  text: string;
  engine: string;
  lang?: string;
}

export interface Synthesis {
  audioBase64: string;
  format: string; // "mp3" | "wav" | ...
  engine: string;
  /** The exact text that was spoken (post think-tag/markdown strip) — evidence for the harness. */
  spokenText: string;
}

/** Parse one voice-engine config string into a resolved endpoint (or a no-op mode). */
export function resolveVoiceEndpoint(config: ThurayaConfig, value: string | undefined, fallback: VoiceEngineKind = "browser"): VoiceEndpoint {
  const v = (value ?? fallback).trim();
  if (v === "disabled" || v === "") return { kind: "disabled" };
  if (v === "browser") return { kind: "browser" };
  const m = /^endpoint:(.+)$/.exec(v);
  if (!m) throw new Error(`Unknown voice engine "${v}" — expected "disabled" | "browser" | "endpoint:<providerId>".`);
  const providerId = m[1];
  const providers = (config as { providers?: Record<string, ProviderEntry> }).providers ?? {};
  const p = providers[providerId];
  if (!p?.baseURL) {
    throw new Error(`Voice endpoint provider "${providerId}" is not in the providers registry (or has no baseURL) — add it to config, not code.`);
  }
  return { kind: "endpoint", providerId, baseURL: p.baseURL.replace(/\/$/, ""), apiKey: p.apiKeyEnv ? process.env[p.apiKeyEnv] : undefined };
}

export class SttEngine {
  private ep: VoiceEndpoint;
  constructor(
    private config: ThurayaConfig,
    private log: (m: string) => void = () => {},
  ) {
    this.ep = resolveVoiceEndpoint(config, (config.interaction as { stt?: string }).stt);
  }

  get mode(): VoiceEngineKind {
    return this.ep.kind;
  }

  /**
   * Transcribe one utterance. Returns null in browser/disabled modes (the client already
   * has — or never will have — the text). Endpoint mode posts multipart audio to the
   * OpenAI-compatible /audio/transcriptions route.
   */
  async transcribe(audio: Buffer, opts: { mime?: string; langHint?: string } = {}): Promise<Transcript | null> {
    if (this.ep.kind !== "endpoint") return null;
    const model = (this.config.interaction as { sttModel?: string }).sttModel ?? "whisper-1";
    const form = new FormData();
    const ext = (opts.mime ?? "audio/webm").split("/")[1]?.split(";")[0] ?? "webm";
    form.set("file", new Blob([new Uint8Array(audio)], { type: opts.mime ?? "audio/webm" }), `utterance.${ext}`);
    form.set("model", model);
    if (opts.langHint) form.set("language", opts.langHint);
    const res = await fetch(`${this.ep.baseURL}/audio/transcriptions`, {
      method: "POST",
      headers: this.ep.apiKey ? { authorization: `Bearer ${this.ep.apiKey}` } : {},
      body: form,
    });
    if (!res.ok) throw new Error(`STT endpoint ${this.ep.providerId} failed: HTTP ${res.status} ${await res.text().then((t) => t.slice(0, 200))}`);
    const body = (await res.json()) as { text?: string; language?: string };
    const text = (body.text ?? "").trim();
    this.log(`[voice] stt(${this.ep.providerId}/${model}): ${text.length} chars transcribed`);
    return { text, engine: `endpoint:${this.ep.providerId}`, lang: body.language };
  }
}

export class TtsEngine {
  private ep: VoiceEndpoint;
  constructor(
    private config: ThurayaConfig,
    private log: (m: string) => void = () => {},
  ) {
    this.ep = resolveVoiceEndpoint(config, (config.interaction as { ttsEngine?: string }).ttsEngine);
  }

  get mode(): VoiceEngineKind {
    return this.ep.kind;
  }

  get enabled(): boolean {
    return this.config.interaction.tts && this.ep.kind !== "disabled";
  }

  /**
   * Synthesize a reply for speaking. Strips think-tags/markdown FIRST (never speak the
   * chain of thought). Returns null in browser mode (the client speaks with its own
   * speechSynthesis after applying the same strip) and disabled mode / master-off.
   */
  async synthesize(text: string, opts: { lang?: string } = {}): Promise<Synthesis | null> {
    if (!this.enabled || this.ep.kind !== "endpoint") return null;
    const spokenText = stripForSpeech(text);
    if (!spokenText) return null;
    const inter = this.config.interaction as { ttsModel?: string; ttsVoice?: string };
    const format = "mp3";
    const res = await fetch(`${this.ep.baseURL}/audio/speech`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(this.ep.apiKey ? { authorization: `Bearer ${this.ep.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: inter.ttsModel ?? "tts-1",
        input: spokenText,
        voice: inter.ttsVoice ?? "alloy",
        response_format: format,
        ...(opts.lang ? { language: opts.lang } : {}),
      }),
    });
    if (!res.ok) throw new Error(`TTS endpoint ${this.ep.providerId} failed: HTTP ${res.status} ${await res.text().then((t) => t.slice(0, 200))}`);
    const audio = Buffer.from(await res.arrayBuffer());
    this.log(`[voice] tts(${this.ep.providerId}): ${spokenText.length} chars -> ${audio.length} bytes ${format}`);
    return { audioBase64: audio.toString("base64"), format, engine: `endpoint:${this.ep.providerId}`, spokenText };
  }
}
