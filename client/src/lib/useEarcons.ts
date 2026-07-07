"use client";
// Phase 5 — bind earcons to app state transitions. Watches the WS context and plays the right
// glass sound on: a confirm card opening (warn for destructive, critical loop for system), a
// reversible/undoable action landing (undo-open), a plain low-tier action (confirm, throttled),
// an error/disconnect (error), and a star close/collapse (collapse). Reduced-audio comes from
// config (interaction.reducedAudio) with a localStorage fallback.
import { useEffect, useRef } from "react";
import { useWs } from "./ws.tsx";
import { playEarcon, startCriticalLoop, stopCriticalLoop } from "./earconsPlayer.ts";

export function useEarcons(): void {
  const { pendingConfirm, turnEvents, starEvents, turnError, status, daemonConfig } = useWs();
  const reduced = daemonConfig?.interaction?.reducedAudio ?? (typeof window !== "undefined" && window.localStorage.getItem("thuraya.reducedAudio") === "1");
  const opts = { reducedAudio: !!reduced };

  const lastTurnRef = useRef(0);
  const lastStarRef = useRef(0);
  const lastConfirmRef = useRef<string | null>(null);
  const lastErrRef = useRef<string | null>(null);
  const lastConfirmSoundRef = useRef(0);

  // Confirm card: warn (destructive) vs critical loop (system).
  useEffect(() => {
    if (!pendingConfirm) { stopCriticalLoop(); lastConfirmRef.current = null; return; }
    if (lastConfirmRef.current === pendingConfirm.requestId) return;
    lastConfirmRef.current = pendingConfirm.requestId;
    const tier = pendingConfirm.request.tier;
    if (tier === "system") startCriticalLoop(opts);
    else if (tier === "destructive") playEarcon("warn", opts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingConfirm?.requestId]);

  // Tool results: undo-open when an undoable action lands; confirm for a plain low-tier action.
  useEffect(() => {
    for (let i = lastTurnRef.current; i < turnEvents.length; i++) {
      const ev = turnEvents[i];
      if (ev.kind !== "tool") continue;
      const tr = ev.toolResult as { ok?: boolean; undo?: unknown; tier?: string } | undefined;
      if (!tr || tr.ok === false) continue;
      if (tr.undo) { playEarcon("undo-open", opts); }
      else if (tr.tier === "read" || tr.tier === "reversible") {
        const now = Date.now();
        if (now - lastConfirmSoundRef.current > 1000) { playEarcon("confirm", opts); lastConfirmSoundRef.current = now; }
      }
    }
    lastTurnRef.current = turnEvents.length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnEvents.length]);

  // Star close / collapse → collapse earcon.
  useEffect(() => {
    for (let i = lastStarRef.current; i < starEvents.length; i++) {
      const a = starEvents[i].event.action;
      if (a === "close" || a === "collapse") playEarcon("collapse", opts);
    }
    lastStarRef.current = starEvents.length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [starEvents.length]);

  // Errors / disconnect.
  useEffect(() => {
    if (turnError && turnError !== lastErrRef.current) { playEarcon("error", opts); lastErrRef.current = turnError; }
    if (!turnError) lastErrRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnError]);
  useEffect(() => {
    if (status === "closed" || status === "error") playEarcon("error", opts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);
}

/** Voice wake earcon — called by the voice loop when the wake word fires. */
export { playEarcon as playRawEarcon } from "./earconsPlayer.ts";
