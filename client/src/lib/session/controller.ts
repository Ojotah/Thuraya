import type { ITransportService } from "../transport/types.ts";
import type { SessionStore } from "./store.ts";
import type {
  SessionControllerApi,
  SessionState,
  PeerInfo,
  ConfirmRequest,
  UiToolResult,
  StarEventEntry,
  Notice,
  SensorLogEntry,
  TurnEvent,
  ElicitRequest,
  SpeechPayload,
  DaemonClientConfig,
} from "./types.ts";
import type { StarEvent } from "@thuraya/shared";
import { detectDeviceClass, detectSensors, getOrCreateDeviceId } from "../device.ts";

const CONSTELLATIONS = [
  { en: "Andromeda", ar: "المرأة المسلسلة" },
  { en: "Antlia", ar: "مفرغة الهواء" },
  { en: "Apus", ar: "طائر الفردوس" },
  { en: "Aquarius", ar: "الدلو" },
  { en: "Aquila", ar: "العقاب" },
  { en: "Ara", ar: "المجمرة" },
  { en: "Aries", ar: "الحمل" },
  { en: "Auriga", ar: "ممسك الأعنة" },
  { en: "Boötes", ar: "العواء" },
  { en: "Caelum", ar: "آلة النقاش" },
  { en: "Camelopardalis", ar: "الزرافة" },
  { en: "Cancer", ar: "السرطان" },
  { en: "Canes Venatici", ar: "السلوقيان" },
  { en: "Canis Major", ar: "الكلب الأكبر" },
  { en: "Canis Minor", ar: "الكلب الأصغر" },
  { en: "Capricornus", ar: "الجدي" },
  { en: "Carina", ar: "القاعدة" },
  { en: "Cassiopeia", ar: "ذات الكرسي" },
  { en: "Centaurus", ar: "قنطورس" },
  { en: "Cepheus", ar: "الملتهب" },
  { en: "Cetus", ar: "قيطس" },
  { en: "Chamaeleon", ar: "الحرباء" },
  { en: "Circinus", ar: "البيكار" },
  { en: "Columba", ar: "الحمامة" },
  { en: "Coma Berenices", ar: "الهلبة" },
  { en: "Corona Australis", ar: "الإكليل الجنوبي" },
  { en: "Corona Borealis", ar: "الإكليل الشمالي" },
  { en: "Corvus", ar: "الغراب" },
  { en: "Crater", ar: "الباطية" },
  { en: "Crux", ar: "صليب الجنوب" },
  { en: "Cygnus", ar: "الدجاجة" },
  { en: "Delphinus", ar: "الدلفين" },
  { en: "Dorado", ar: "أبو سيف" },
];

export class SessionController implements SessionControllerApi {
  private uiPending = new Map<string, { resolve: (r: UiToolResult) => void; timer: ReturnType<typeof setTimeout> }>();
  private starRev = new Map<string, number>();
  private uiSeq = 0;
  private noticeSeq = 0;
  private starSeq = 0;
  private unsubStatus: (() => void) | null = null;
  private unsubMsg: (() => void) | null = null;

  constructor(
    private transport: ITransportService,
    private store: SessionStore
  ) {}

  public connect(wsUrl: string, token: string) {
    const id = getOrCreateDeviceId();
    const cls = detectDeviceClass();

    this.store.setState({
      deviceId: id,
      deviceClass: cls,
      wsUrl,
      token,
    });

    if (this.unsubStatus) this.unsubStatus();
    if (this.unsubMsg) this.unsubMsg();

    this.unsubStatus = this.transport.onStatusChange((status) => {
      this.store.setState({ status });
    });

    this.unsubMsg = this.transport.subscribe(this.handleFrame);

    // Initial connection payload
    const getSkyId = () => {
      if (typeof window !== "undefined") {
        return window.localStorage.getItem("thuraya.skyId") || undefined;
      }
      return undefined;
    };

    this.transport
      .connect(wsUrl, token, () => ({
        deviceId: id,
        deviceClass: cls,
        sensors: detectSensors(),
        skyId: getSkyId(),
      }))
      .catch((e) => {
        console.error("Failed to connect transport", e);
      });
  }

  public disconnect() {
    if (this.unsubStatus) this.unsubStatus();
    if (this.unsubMsg) this.unsubMsg();
    this.unsubStatus = null;
    this.unsubMsg = null;
  }

  private handleFrame = (frame: Record<string, unknown>) => {
    const channel = frame.channel as string | undefined;
    const eventKind = frame.event as string | undefined;
    const payload = (frame.payload ?? {}) as Record<string, unknown>;

    if (channel === "session") {
      if (eventKind === "error") {
        return;
      }
      if (typeof window !== "undefined") {
        window.localStorage.setItem("thuraya.skyId", payload.skyId as string);
      }

      const backendSkies = (payload.skies as { id: string; created_at: string }[]) ?? [];
      const formattedSkies = backendSkies.map((s) => {
        let hash = 0;
        for (let i = 0; i < s.id.length; i++) hash = Math.imul(31, hash) + s.id.charCodeAt(i) | 0;
        const c = CONSTELLATIONS[Math.abs(hash) % 33];
        return { id: s.id, label: c.en.toUpperCase(), labelAr: c.ar };
      });

      const history = (payload.history as { role: string; content: string }[]) ?? [];
      const messages = history
        .filter((m) => m.role === "user" || m.role === "assistant")
        .map((m) => ({ role: m.role as "user" | "assistant", text: m.content }));

      this.store.setState((prev) => {
        const next: Partial<SessionState> = {
          skyId: payload.skyId as string,
          resumed: !!payload.resumed,
          historyLength: (payload.historyLength as number) ?? 0,
          peers: (payload.peers as PeerInfo[]) ?? [],
          skies: formattedSkies,
          initialStars: (payload.stars as Record<string, unknown>[]) ?? [],
          messages,
          pendingElicit: null,
        };

        if (payload.skyDirection === "rtl" || payload.skyDirection === "ltr") {
          next.arrangeDir = payload.skyDirection;
        }
        if (typeof payload.skyLanguage === "string") {
          next.turnLang = payload.skyLanguage;
        }
        if (payload.config && typeof payload.config === "object") {
          next.daemonConfig = payload.config as DaemonClientConfig;
        }
        return next;
      });
      return;
    }

    if (channel === "elicit" && eventKind === "update") {
      this.store.setState({
        pendingElicit: {
          requestId: payload.requestId as string,
          question: (payload.question as string) ?? "",
          options: (payload.options as string[]) ?? [],
          reason: payload.reason as string | undefined,
          ts: Date.now(),
        },
      });
      return;
    }

    if (channel === "profile") {
      this.store.setState({ profile: payload.profile as any });
      return;
    }

    if (channel === "confirm" && eventKind === "update") {
      this.store.setState({ pendingConfirm: payload as unknown as ConfirmRequest });
      return;
    }

    if (channel === "sensor" && eventKind === "delta") {
      this.store.setState((prev) => ({
        sensorLog: [...prev.sensorLog.slice(-49), { ...(payload as Omit<SensorLogEntry, "ts">), ts: Date.now() }],
      }));
      return;
    }

    if (channel === "ui" && eventKind === "update") {
      const reqId = payload.requestId as string | undefined;
      if (reqId) {
        const pending = this.uiPending.get(reqId);
        if (pending) {
          clearTimeout(pending.timer);
          this.uiPending.delete(reqId);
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

    if (channel === "config") {
      if (eventKind === "update" && payload.config && typeof payload.config === "object") {
        this.store.setState({ daemonConfig: payload.config as DaemonClientConfig });
      } else if (eventKind === "error") {
        this.pushNotice((payload.message as string) ?? "settings rejected", "error");
      }
      return;
    }

    const applyStarEvent = (ev: StarEvent) => {
      const seen = this.starRev.get(ev.starId) ?? -1;
      if (ev.revision <= seen) return;
      this.starRev.set(ev.starId, ev.revision);
      this.store.setState((prev) => ({
        starEvents: [...prev.starEvents.slice(-99), { seq: this.starSeq++, event: ev, ts: Date.now() }],
      }));
    };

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
        this.store.setState((prev) => {
          const next: Partial<SessionState> = {};
          if (payload.turnLanguage && typeof payload.turnLanguage === "object") {
            const tl = payload.turnLanguage as { lang?: string; dir?: string };
            if (tl.dir === "rtl" || tl.dir === "ltr") next.arrangeDir = tl.dir;
            if (typeof tl.lang === "string") next.turnLang = tl.lang;
          }
          if (payload.speech && typeof payload.speech === "object") {
            next.lastSpeech = payload.speech as unknown as SpeechPayload;
          }
          if (payload.transcript && typeof payload.transcript === "object") {
            const tr = payload.transcript as { text?: string };
            if (tr.text) {
              next.messages = [...prev.messages, { role: "user", text: tr.text! }];
            }
          }
          if (payload.toolResult !== undefined) {
            next.turnEvents = [
              ...(next.turnEvents || prev.turnEvents),
              {
                kind: "tool",
                toolResult: payload.toolResult,
                toolName: typeof payload.toolName === "string" ? payload.toolName : undefined,
                visualization: payload.visualization,
                ts,
              },
            ];
            const tr = payload.toolResult as { display?: { kind?: string }; summary?: string } | undefined;
            if (tr && (tr.display?.kind === "text" || tr.display?.kind === "none") && tr.summary) {
              // Defer this to avoid mid-render state updates
              setTimeout(() => this.pushNotice(tr.summary!, "read"), 0);
            }
          }
          if (payload.costEstimate !== undefined) {
            next.turnEvents = [
              ...(next.turnEvents || prev.turnEvents),
              { kind: "cost", costEstimate: payload.costEstimate as TurnEvent["costEstimate"], ts },
            ];
          }
          return next;
        });
        return;
      }
      if (eventKind === "error") {
        const msg = ((payload.message ?? payload.text) as string) ?? "error";
        this.store.setState({ turnError: msg, turnActive: false });
        this.pushNotice(msg, "error");
        return;
      }
      if (eventKind === "done") {
        this.store.setState((prev) => ({
          messages: [...prev.messages, { role: "assistant", text: (payload.text as string) ?? "" }],
          turnActive: false,
        }));
        return;
      }
    }
  };

  public pushNotice = (text: string, tier?: string) => {
    const id = `n${this.noticeSeq++}`;
    this.store.setState((prev) => ({
      notices: [...prev.notices.slice(-49), { id, text, tier, ts: Date.now() }],
    }));
  };

  public dismissNotice = (id: string) => {
    this.store.setState((prev) => ({
      notices: prev.notices.filter((n) => n.id !== id),
    }));
  };

  public dismissStarEvent = (seq: number) => {
    this.store.setState((prev) => ({
      starEvents: prev.starEvents.filter((e) => e.seq !== seq),
    }));
  };

  public clearTurnError = () => this.store.setState({ turnError: null });
  public clearMessages = () => this.store.setState({ messages: [] });
  public clearSpeech = () => this.store.setState({ lastSpeech: null });

  public setWsUrl = (u: string) => {
    this.store.setState({ wsUrl: u });
    if (typeof window !== "undefined") {
      window.localStorage.setItem("thuraya.wsUrl", u);
    }
  };

  public setToken = (t: string) => {
    this.store.setState({ token: t });
    if (typeof window !== "undefined") {
      window.localStorage.setItem("thuraya.token", t);
    }
  };

  public sendRaw = (obj: unknown) => {
    if (this.transport.getStatus() === "open") {
      this.transport.send(obj as Record<string, unknown>);
    }
  };

  public sendChat = (text: string, opts?: { modality?: "text" | "voice"; language?: string }) => {
    const { skyId } = this.store.getSnapshot();
    this.store.setState((prev) => ({
      messages: [...prev.messages, { role: "user", text }],
      turnEvents: [],
      turnError: null,
      turnActive: true,
      lastTurnModality: opts?.modality ?? "text",
    }));

    this.sendRaw({
      type: "chat",
      text,
      modality: opts?.modality ?? "text",
      ...(opts?.language ? { language: opts.language } : {}),
      skyId,
    });
  };

  public stopChat = () => {
    this.store.setState({ turnActive: false });
    this.sendRaw({ type: "cancel-turn" });
  };

  public respondElicit = (requestId: string, answer: string, modality: "text" | "voice" | "tap" = "tap") => {
    this.sendRaw({ type: "elicit-response", requestId, answer, answerModality: modality });
    this.store.setState({ pendingElicit: null });
  };

  public callTool = (tool: string, args: Record<string, unknown> = {}, opts?: { timeoutMs?: number }): Promise<UiToolResult> => {
    const requestId = `uit-${Date.now().toString(36)}-${this.uiSeq++}`;
    return new Promise<UiToolResult>((resolve) => {
      if (this.transport.getStatus() !== "open") {
        resolve({ ok: false, error: "not connected" });
        return;
      }
      const timer = setTimeout(() => {
        this.uiPending.delete(requestId);
        resolve({ ok: false, error: "timeout" });
      }, opts?.timeoutMs ?? 120_000);
      this.uiPending.set(requestId, { resolve, timer });
      const { skyId } = this.store.getSnapshot();
      this.sendRaw({ type: "ui-tool", requestId, tool, args, skyId });
    });
  };

  public setConfig = (patch: Record<string, unknown>) => {
    this.sendRaw({ type: "set-config", patch });
  };

  public fileUrl = (path: string): string => {
    const { wsUrl, token } = this.store.getSnapshot();
    const base = wsUrl.replace(/^ws(s?):\/\//, "http$1://").replace(/\/+$/, "");
    return `${base}/file?path=${encodeURIComponent(path)}&token=${encodeURIComponent(token)}`;
  };

  public proxyUrl = (url: string): string => {
    const { wsUrl, token } = this.store.getSnapshot();
    const base = wsUrl.replace(/^ws(s?):\/\//, "http$1://").replace(/\/+$/, "");
    return `${base}/proxy?url=${encodeURIComponent(url)}&token=${encodeURIComponent(token)}`;
  };

  public switchSky = (id: string) => {
    this.store.setState({ turnEvents: [], turnError: null, turnActive: false });
    this.sendRaw({ type: "switch-sky", skyId: id });
  };

  public createSky = () => {
    this.store.setState({ turnEvents: [], turnError: null, turnActive: false });
    this.sendRaw({ type: "create-sky" });
  };

  public deleteSky = (id: string) => {
    this.sendRaw({ type: "delete-sky", skyId: id });
  };

  public closeStarOnServer = (starId: string) => {
    this.sendRaw({ type: "star-close", starId });
  };

  public respondConfirm = (requestId: string, confirmed: boolean, confidence: number, passphrase?: string) => {
    this.sendRaw({ type: "confirm-response", requestId, confirmed, confidence, ...(passphrase ? { passphrase } : {}) });
    this.store.setState({ pendingConfirm: null });
  };

  public sendSensorSample = (sensor: string, sample: unknown) => {
    this.sendRaw({ type: "sensor", sensor, sample });
  };

  public reportFidelity = (mode: string, tier: string) => {
    this.sendRaw({ type: "fidelity", fidelityMode: mode, fidelityTier: tier });
  };

  public onFrame = (cb: (frame: Record<string, unknown>) => void) => {
    return this.transport.subscribe(cb);
  };
}
