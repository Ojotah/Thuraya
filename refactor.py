import re

with open("client/src/lib/ws.tsx", "r") as f:
    content = f.read()

# 1. Imports
content = content.replace(
    'import { detectDeviceClass, detectSensors, getOrCreateDeviceId, type DeviceClass } from "./device.ts";',
    'import { detectDeviceClass, detectSensors, getOrCreateDeviceId, type DeviceClass } from "./device.ts";\nimport { TransportProvider, useTransport } from "./transport/TransportContext.tsx";'
)

# 2. WsProvider definition
content = content.replace(
    'export function WsProvider({ children }: { children: ReactNode }) {',
    '''export function WsProvider({ children }: { children: ReactNode }) {
  return (
    <TransportProvider>
      <WsStateProvider>
        {children}
      </WsStateProvider>
    </TransportProvider>
  );
}

function WsStateProvider({ children }: { children: ReactNode }) {
  const transport = useTransport();'''
)

# 3. Remove old refs
refs_pattern = re.compile(r'  const wsRef = useRef<WebSocket \| null>\(null\);\n.*?  const \[reconnectNonce, setReconnectNonce\] = useState\(0\);', re.DOTALL)

replacement_refs = '''  const skyIdRef = useRef<string | null>(null);
  // Phase 4: in-flight ui-tool requests awaiting their `ui` frame, keyed by requestId.
  const uiPendingRef = useRef(new Map<string, { resolve: (r: UiToolResult) => void; timer: ReturnType<typeof setTimeout> }>());
  const uiSeqRef = useRef(0);
  // Phase 4: per-star last-seen revision — an event may arrive on BOTH the turn stream and the
  // background `stars` channel; revisions are monotonic per star, so apply each exactly once.
  const starRevRef = useRef(new Map<string, number>());
  const noticeSeqRef = useRef(0);'''

content = refs_pattern.sub(replacement_refs, content)

# 4. Replace useEffect
effect_pattern = re.compile(r'  useEffect\(\(\) => \{\n    if \(!wsUrl\) return;.*?  \}, \[wsUrl, token, reconnectNonce\]\);', re.DOTALL)

replacement_effect = '''  useEffect(() => {
    if (!wsUrl) return;
    const id = getOrCreateDeviceId();
    const cls = detectDeviceClass();
    setDeviceId(id);
    setDeviceClass(cls);

    const unsubStatus = transport.onStatusChange(setStatus);
    const unsubMsg = transport.subscribe((frame) => {
      const channel = frame.channel as string | undefined;
      const eventKind = frame.event as string | undefined;
      const payload = (frame.payload ?? {}) as Record<string, unknown>;

      if (channel === "session") {
        if (eventKind === "error") {
          return;
        }
        setSkyId(payload.skyId as string);
        skyIdRef.current = payload.skyId as string;
        window.localStorage.setItem("thuraya.skyId", payload.skyId as string);
        setResumed(!!payload.resumed);
        setHistoryLength((payload.historyLength as number) ?? 0);
        setPeers((payload.peers as PeerInfo[]) ?? []);
        const backendSkies = (payload.skies as { id: string; created_at: string }[]) ?? [];
        setSkies(backendSkies.map((s) => {
          let hash = 0;
          for (let i = 0; i < s.id.length; i++) hash = Math.imul(31, hash) + s.id.charCodeAt(i) | 0;
          const c = CONSTELLATIONS[Math.abs(hash) % 33];
          return { id: s.id, label: c.en.toUpperCase(), labelAr: c.ar };
        }));
        setInitialStars((payload.stars as Record<string, unknown>[]) ?? []);
        const history = (payload.history as { role: string; content: string }[]) ?? [];
        setMessages(
          history
            .filter((m) => m.role === "user" || m.role === "assistant")
            .map((m) => ({ role: m.role as "user" | "assistant", text: m.content })),
        );
        // Phase 2: restore the sky's arrangement direction + take the config snapshot.
        if (payload.skyDirection === "rtl" || payload.skyDirection === "ltr") setArrangeDir(payload.skyDirection);
        if (typeof payload.skyLanguage === "string") setTurnLang(payload.skyLanguage);
        if (payload.config && typeof payload.config === "object") setDaemonConfig(payload.config as DaemonClientConfig);
        setPendingElicit(null);
        return;
      }
      // Phase 2: the model's clarifying question — one short, tap-or-say-answerable card.
      if (channel === "elicit" && eventKind === "update") {
        setPendingElicit({
          requestId: payload.requestId as string,
          question: (payload.question as string) ?? "",
          options: (payload.options as string[]) ?? [],
          reason: payload.reason as string | undefined,
          ts: Date.now(),
        });
        return;
      }
      if (channel === "profile") {
        setProfile(payload.profile as ShellProfile);
        return;
      }
      if (channel === "confirm" && eventKind === "update") {
        setPendingConfirm(payload as unknown as ConfirmRequest);
        return;
      }
      if (channel === "sensor" && eventKind === "delta") {
        setSensorLog((log) => [...log.slice(-49), { ...(payload as Omit<SensorLogEntry, "ts">), ts: Date.now() }]);
        return;
      }
      // Phase 4: ui-tool responses — resolve the matching in-flight promise.
      if (channel === "ui" && eventKind === "update") {
        const reqId = payload.requestId as string | undefined;
        if (reqId) {
          const pending = uiPendingRef.current.get(reqId);
          if (pending) {
            clearTimeout(pending.timer);
            uiPendingRef.current.delete(reqId);
            pending.resolve({
              ok: payload.ok !== false,
              content: payload.content as Record<string, unknown> | undefined,
              error: payload.error as string | undefined,
              tier: payload.tier as string | undefined,
            });
          }
        }
        return;
      }
      // Phase 5: fresh config snapshot after a set-config write (any device on this sky).
      if (channel === "config") {
        if (eventKind === "update" && payload.config && typeof payload.config === "object") {
          setDaemonConfig(payload.config as DaemonClientConfig);
        } else if (eventKind === "error") {
          pushNotice((payload.message as string) ?? "settings rejected", "error");
        }
        return;
      }
      const applyStarEvent = (ev: StarEvent) => {
        const seen = starRevRef.current.get(ev.starId) ?? -1;
        if (ev.revision <= seen) return; // already applied via the other channel
        starRevRef.current.set(ev.starId, ev.revision);
        setStarEvents((es) => [...es.slice(-99), { seq: starSeqRef.current++, event: ev, ts: Date.now() }]);
      };
      // Phase 4: star events born OUTSIDE a turn (background research, scheduled agents).
      if (channel === "stars" && eventKind === "star" && payload.starEvent) {
        applyStarEvent(payload.starEvent as StarEvent);
        return;
      }
      if (channel === "turn") {
        if (eventKind === "star" && payload.starEvent) {
          applyStarEvent(payload.starEvent as StarEvent);
          return;
        }
        if (eventKind === "update") {
          const ts = Date.now();
          // Phase 2: request language → arrangement direction for this turn (§1.4).
          if (payload.turnLanguage && typeof payload.turnLanguage === "object") {
            const tl = payload.turnLanguage as { lang?: string; dir?: string };
            if (tl.dir === "rtl" || tl.dir === "ltr") setArrangeDir(tl.dir);
            if (typeof tl.lang === "string") setTurnLang(tl.lang);
          }
          // Phase 2: daemon-synthesized speech (endpoint TTS) for a voice turn.
          if (payload.speech && typeof payload.speech === "object") {
            setLastSpeech(payload.speech as unknown as SpeechPayload);
          }
          // Phase 2: a daemon-side (endpoint STT) transcript — show it as the user's message.
          if (payload.transcript && typeof payload.transcript === "object") {
            const tr = payload.transcript as { text?: string };
            if (tr.text) setMessages((m) => [...m, { role: "user", text: tr.text! }]);
          }
          if (payload.toolResult !== undefined) {
            setTurnEvents((es) => [...es, { kind: "tool", toolResult: payload.toolResult, toolName: typeof payload.toolName === "string" ? payload.toolName : undefined, visualization: payload.visualization, ts }]);
            const tr = payload.toolResult as { display?: { kind?: string }; summary?: string } | undefined;
            if (tr && (tr.display?.kind === "text" || tr.display?.kind === "none") && tr.summary) {
              pushNotice(tr.summary, "read");
            }
          }
          if (payload.costEstimate !== undefined) {
            setTurnEvents((es) => [...es, { kind: "cost", costEstimate: payload.costEstimate as TurnEvent["costEstimate"], ts }]);
          }
          return;
        }
        if (eventKind === "error") {
          const msg = ((payload.message ?? payload.text) as string) ?? "error";
          setTurnError(msg);
          setTurnActive(false);
          // Critical messages stay reviewable in the notification center after dismissal.
          pushNotice(msg, "error");
          return;
        }
        if (eventKind === "done") {
          setMessages((m) => [...m, { role: "assistant", text: (payload.text as string) ?? "" }]);
          setTurnActive(false);
          return;
        }
      }
    });

    transport.connect(wsUrl, token, {
      deviceId: id,
      deviceClass: cls,
      sensors: detectSensors(),
      skyId: window.localStorage.getItem("thuraya.skyId") || undefined,
    }).catch(console.error);

    return () => {
      unsubStatus();
      unsubMsg();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wsUrl, token, transport]);'''

content = effect_pattern.sub(replacement_effect, content)

# 5. sendRaw
send_raw_pattern = re.compile(r'  const sendRaw = useCallback\(\(obj: unknown\) => \{\n    if \(wsRef\.current\?\.readyState === WebSocket\.OPEN\) wsRef\.current\.send\(JSON\.stringify\(obj\)\);\n  \}, \[\]\);')
replacement_send_raw = '''  const sendRaw = useCallback((obj: unknown) => {
    if (transport.getStatus() === "open") transport.send(obj as Record<string, unknown>);
  }, [transport]);'''
content = send_raw_pattern.sub(replacement_send_raw, content)

# 6. onFrame
onframe_pattern = re.compile(r'  const onFrame = \(\(cb: \(frame: Record<string, unknown>\) => void\) => \{\n    listenersRef\.current\.add\(cb\);\n    return \(\) => listenersRef\.current\.delete\(cb\);\n  \}\);')
replacement_onframe = '''  const onFrame = (cb: (frame: Record<string, unknown>) => void) => {
    return transport.subscribe(cb);
  };'''
content = onframe_pattern.sub(replacement_onframe, content)

with open("client/src/lib/ws.tsx", "w") as f:
    f.write(content)

print("Done.")
