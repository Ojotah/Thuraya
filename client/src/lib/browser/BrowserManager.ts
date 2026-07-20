import { BrowserSession } from "./BrowserSession";
import { BrowserHost } from "./types";

export class BrowserManager {
  private static instance: BrowserManager;
  private sessions: Map<string, BrowserSession> = new Map();

  private constructor() {}

  public static getInstance(): BrowserManager {
    if (!BrowserManager.instance) {
      BrowserManager.instance = new BrowserManager();
    }
    return BrowserManager.instance;
  }

  public getOrCreateSession(id: string, host: BrowserHost): BrowserSession {
    if (!this.sessions.has(id)) {
      this.sessions.set(id, new BrowserSession(id, host));
    }
    return this.sessions.get(id)!;
  }

  public getSession(id: string): BrowserSession | undefined {
    return this.sessions.get(id);
  }

  public removeSession(id: string) {
    this.sessions.delete(id);
  }
}
