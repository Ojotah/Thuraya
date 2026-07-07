"use client";
// The voice loop (THURAYA-PLAN.md Phase 2) — a headless component that closes the
// wake → STT → turn → TTS circle around the shell:
//   • AMBIENT mode (config interaction.defaultMode="ambient"): arms the wake word on mount
//     so saying it opens a listening window — no hands. Push-to-talk stays available either way.
//   • Adopts the CONFIGURED wake word from the daemon's hello config snapshot.
//   • Speaks replies to VOICE turns: browser mode uses speechSynthesis (think-tags/markdown
//     stripped first, barge-in cancels mid-sentence); endpoint mode plays the daemon's
//     synthesized audio from the `speech` frame.
// Voice degrades gracefully: with no SpeechRecognition, everything here no-ops and the
// shell stays a fully working chat-first surface.
import { useEffect, useRef } from "react";
import { useWs } from "../../../src/lib/ws.tsx";
import { useVoice } from "../../../src/perception/react.tsx";
import { stripForSpeech } from "../../../src/lib/speech.ts";

export function VoiceLoop(): null {
  const { daemonConfig, messages, lastTurnModality, lastSpeech, clearSpeech, turnActive } = useWs();
  const voice = useVoice();

  // Configured wake word + ambient arming, once the daemon's config snapshot arrives.
  const armedRef = useRef(false);
  useEffect(() => {
    const inter = daemonConfig?.interaction;
    if (!inter) return;
    if (inter.wakeWord) voice.engineRef.current?.setWakeWord(inter.wakeWord);
    if (inter.defaultMode === "ambient" && voice.capabilities.stt && !armedRef.current) {
      armedRef.current = true;
      voice.arm();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [daemonConfig]);

  // Browser TTS: when a VOICE turn's reply lands (last assistant message), speak it —
  // stripped for speech. Endpoint TTS mode instead delivers a `speech` frame (below);
  // the tts master switch and engine mode both come from config.
  const spokenCountRef = useRef(messages.length);
  useEffect(() => {
    if (messages.length <= spokenCountRef.current) {
      spokenCountRef.current = messages.length;
      return;
    }
    const last = messages[messages.length - 1];
    spokenCountRef.current = messages.length;
    const inter = daemonConfig?.interaction;
    const browserTts = (inter?.ttsEngine ?? "browser") === "browser";
    if (last.role === "assistant" && lastTurnModality === "voice" && (inter?.tts ?? true) && browserTts && !turnActive) {
      const spoken = stripForSpeech(last.text);
      if (spoken) voice.speak(spoken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);

  // Endpoint TTS: play the daemon-synthesized reply audio (already stripped daemon-side).
  useEffect(() => {
    if (!lastSpeech) return;
    try {
      const audio = new Audio(`data:audio/${lastSpeech.format};base64,${lastSpeech.audioBase64}`);
      void audio.play().catch(() => {/* autoplay blocked — the text reply is already visible */});
    } finally {
      clearSpeech();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastSpeech]);

  return null;
}
