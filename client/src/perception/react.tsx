"use client";
// FusionProvider + hooks (§4.3) — wires voice.ts / camera.ts / gesture.ts into one shared
// FusionBus and exposes live state to the design surfaces (VoiceSurface, CameraArView,
// GestureHud). Surfaces call useVoice()/useCamera()/useGesture() and feature-detect: when a
// capability is unavailable they fall back to their existing DESIGN-ONLY static rendering.
//
// This module does not import ws.tsx's WsProvider requirement — it's independent of transport
// so it can be tested/used standalone. Wiring a captured frame to the daemon (sendRaw) is done
// by the *surface* component (which already has useWs()), using CameraEngine.toChatPayload().

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { FusionBus, buildIntent, type Intent, type FusionEvent, type IntentTier } from "./fusion.ts";
import { VoiceEngine, detectVoiceCapabilities, type VoiceState, type VoiceCapabilities } from "./voice.ts";
import { CameraEngine, detectCameraCapabilities, type CameraState, type CameraCapabilities, type DetectionBox } from "./camera.ts";
import { GestureEngine, FakeLandmarkSource, type GestureName, type LandmarkSource } from "./gesture.ts";
import type { Modality } from "../../app/components/ui/ModalityTag.tsx";

interface FusionContextValue {
  bus: FusionBus;
  events: FusionEvent[];
  lastIntent: Intent | null;
  /** Build+register an intent from the current bus state (see fusion.ts buildIntent). Surfaces/
      orchestration glue call this once a turn closes; it is otherwise unused by the widgets. */
  submitIntent: (text: string, speechTs: number, opts: { confidence: number; tier: IntentTier; modalities: Modality[] }) => Intent;

  voice: {
    capabilities: VoiceCapabilities;
    state: VoiceState;
    partial: string;
    lastFinal: string;
    error: string | null;
    engineRef: React.MutableRefObject<VoiceEngine | null>;
    arm: () => void;
    disarm: () => void;
    pushToTalk: () => void;
    speak: (text: string) => void;
  };

  camera: {
    capabilities: CameraCapabilities;
    state: CameraState;
    error: string | null;
    detections: DetectionBox[];
    engineRef: React.MutableRefObject<CameraEngine | null>;
    attach: (videoEl: HTMLVideoElement) => void;
    start: () => Promise<void>;
    stop: () => void;
    captureFrame: (opts?: { targetLabel?: string }) => { frameId: string; dataUrl: string; cloudVision: boolean } | null;
  };

  gesture: {
    cursor: { x: number; y: number } | null;
    lastGesture: GestureName | "none";
    lastGestureConfidence: number;
    halted: boolean;
    engineRef: React.MutableRefObject<GestureEngine | null>;
    /** Wire a real/injected landmark source (FakeLandmarkSource for dev, MediaPipe once vendored). */
    start: (source?: LandmarkSource) => void;
    stop: () => void;
  };
}

const FusionContext = createContext<FusionContextValue | null>(null);

export function FusionProvider({ children, lang = "ar-SA" }: { children: ReactNode; lang?: string }): React.ReactElement {
  const busRef = useRef<FusionBus>(new FusionBus());
  const [events, setEvents] = useState<FusionEvent[]>([]);
  const [lastIntent, setLastIntent] = useState<Intent | null>(null);

  // --- voice ---
  const voiceEngineRef = useRef<VoiceEngine | null>(null);
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [partial, setPartial] = useState("");
  const [lastFinal, setLastFinal] = useState("");
  const [voiceError, setVoiceError] = useState<string | null>(null);

  // --- camera ---
  const cameraEngineRef = useRef<CameraEngine | null>(null);
  const [cameraState, setCameraState] = useState<CameraState>("idle");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [detections, setDetections] = useState<DetectionBox[]>([]);

  // --- gesture ---
  const gestureEngineRef = useRef<GestureEngine | null>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [lastGesture, setLastGesture] = useState<GestureName | "none">("none");
  const [lastGestureConfidence, setLastGestureConfidence] = useState(0);
  const [halted, setHalted] = useState(false);

  useEffect(() => {
    const unsub = busRef.current.subscribe((e) => {
      setEvents((prev) => (prev.length > 300 ? [...prev.slice(-299), e] : [...prev, e]));
      if (e.kind === "vision.capture" && e.detections) {
        setDetections(e.detections.map((d) => ({ x: d.x, y: d.y, w: d.w, h: d.h, label: d.label })));
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    const engine = new VoiceEngine({
      bus: busRef.current,
      lang,
      onState: setVoiceState,
      onPartial: setPartial,
      onFinal: (text) => setLastFinal(text),
      onError: setVoiceError,
    });
    voiceEngineRef.current = engine;
    return () => engine.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  useEffect(() => {
    return () => cameraEngineRef.current?.destroy();
  }, []);

  useEffect(() => {
    return () => gestureEngineRef.current?.stop();
  }, []);

  const value = useMemo<FusionContextValue>(
    () => ({
      bus: busRef.current,
      events,
      lastIntent,
      submitIntent: (text, speechTs, opts) => {
        const intent = buildIntent({ text, speechTs, bus: busRef.current, confidence: opts.confidence, tier: opts.tier, modalities: opts.modalities });
        setLastIntent(intent);
        return intent;
      },
      voice: {
        capabilities: detectVoiceCapabilities(),
        state: voiceState,
        partial,
        lastFinal,
        error: voiceError,
        engineRef: voiceEngineRef,
        arm: () => voiceEngineRef.current?.armWakeWord(),
        disarm: () => voiceEngineRef.current?.disarm(),
        pushToTalk: () => voiceEngineRef.current?.pushToTalk(),
        speak: (text: string) => voiceEngineRef.current?.speak(text),
      },
      camera: {
        capabilities: detectCameraCapabilities(),
        state: cameraState,
        error: cameraError,
        detections,
        engineRef: cameraEngineRef,
        attach: (videoEl: HTMLVideoElement) => {
          cameraEngineRef.current?.destroy();
          cameraEngineRef.current = new CameraEngine({
            bus: busRef.current,
            videoEl,
            onState: setCameraState,
            onError: setCameraError,
          });
        },
        start: async () => {
          await cameraEngineRef.current?.start();
        },
        stop: () => cameraEngineRef.current?.stop(),
        captureFrame: (opts) => cameraEngineRef.current?.captureFrame(opts) ?? null,
      },
      gesture: {
        cursor,
        lastGesture,
        lastGestureConfidence,
        halted,
        engineRef: gestureEngineRef,
        start: (source?: LandmarkSource) => {
          gestureEngineRef.current?.stop();
          const src = source ?? new FakeLandmarkSource();
          const engine = new GestureEngine({
            bus: busRef.current,
            source: src,
            onCursor: (pos) => setCursor(pos),
            onGesture: (g, c) => {
              setLastGesture(g);
              setLastGestureConfidence(c);
            },
            onHalt: () => {
              setHalted(true);
              setTimeout(() => setHalted(false), 1200);
            },
          });
          gestureEngineRef.current = engine;
          engine.start();
        },
        stop: () => {
          gestureEngineRef.current?.stop();
          gestureEngineRef.current = null;
        },
      },
    }),
    [events, lastIntent, voiceState, partial, lastFinal, voiceError, cameraState, cameraError, detections, cursor, lastGesture, lastGestureConfidence, halted],
  );

  return <FusionContext.Provider value={value}>{children}</FusionContext.Provider>;
}

export function useFusion(): FusionContextValue {
  const v = useContext(FusionContext);
  if (!v) throw new Error("useFusion() called outside <FusionProvider>");
  return v;
}

export function useVoice() {
  return useFusion().voice;
}

export function useCamera() {
  return useFusion().camera;
}

export function useGesture() {
  return useFusion().gesture;
}
