import type { SessionState } from "./types.ts";

export const getInitialState = (): SessionState => ({
  status: "connecting",
  deviceId: null,
  deviceClass: null,
  skyId: null,
  profile: null,
  resumed: false,
  historyLength: 0,
  peers: [],
  skies: [],
  initialStars: [],
  messages: [],
  pendingConfirm: null,
  sensorLog: [],
  turnEvents: [],
  starEvents: [],
  turnError: null,
  turnActive: false,
  notices: [],
  arrangeDir: null,
  turnLang: null,
  pendingElicit: null,
  lastSpeech: null,
  daemonConfig: null,
  lastTurnModality: null,
  wsUrl: "ws://127.0.0.1:8888",
  token: "",
});

export class SessionStore {
  private state: SessionState;
  private listeners = new Set<() => void>();

  constructor(initial: SessionState) {
    this.state = initial;
  }

  public getSnapshot = (): SessionState => {
    return this.state;
  };

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public setState(
    patch: Partial<SessionState> | ((prev: SessionState) => Partial<SessionState>)
  ): void {
    const nextState = typeof patch === "function" ? patch(this.state) : patch;
    
    // Quick shallow equal to prevent unnecessary react renders
    let hasChanged = false;
    for (const key in nextState) {
      if ((nextState as any)[key] !== (this.state as any)[key]) {
        hasChanged = true;
        break;
      }
    }
    
    if (hasChanged) {
      this.state = { ...this.state, ...nextState };
      this.listeners.forEach((listener) => listener());
    }
  }
}
