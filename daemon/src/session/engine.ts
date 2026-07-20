// Per-sky session/context engine (§13.5). A sky = a session with its own rolling
// context, trimming policy, and persistence via SQLite. Skies persist and resume
// until explicitly deleted. Cross-sky long-term memory (§3.8) is P15.
import { randomUUID } from "node:crypto";
import type { IStorageEngine, SkyMeta } from "../storage/types.ts";
import type { ChatMessage } from "../model/types.ts";

export type { SkyMeta };

const MAX_MESSAGES_IN_CONTEXT = 40;

export class SkyEngine {
  constructor(private storage: IStorageEngine) {}

  createSky(opts: { id?: string; deviceId?: string; model?: string } = {}): SkyMeta {
    const id = opts.id ?? `sky-${randomUUID()}`;
    const now = new Date().toISOString();
    const sky: SkyMeta = {
      id,
      createdAt: now,
      deviceId: opts.deviceId,
      model: opts.model,
      state: "active",
    };
    this.storage.createSky(sky);
    return sky;
  }

  resumeSky(id: string): SkyMeta | null {
    return this.storage.getSky(id);
  }

  setTurnLanguage(skyId: string, language: string, direction: "rtl" | "ltr"): void {
    this.storage.updateSkyLanguage(skyId, language, direction);
  }

  setPinnedModel(skyId: string, modelId: string | null): void {
    this.storage.updateSkyModel(skyId, modelId);
  }

  latestActiveSky(): SkyMeta | null {
    return this.storage.getLatestActiveSky();
  }

  resumeOrCreateSky(opts: { id?: string | null; deviceId?: string; model?: string } = {}): { sky: SkyMeta; resumed: boolean } {
    if (opts.id) {
      const found = this.resumeSky(opts.id);
      if (found) return { sky: found, resumed: true };
    }
    const latest = this.latestActiveSky();
    if (latest) return { sky: latest, resumed: true };
    return { sky: this.createSky({ deviceId: opts.deviceId, model: opts.model }), resumed: false };
  }

  listSkies(): SkyMeta[] {
    return this.storage.listSkies();
  }

  appendMessage(skyId: string, role: ChatMessage["role"], content: string): void {
    const id = `msg-${randomUUID()}`;
    const now = new Date().toISOString();
    this.storage.appendMessage(id, skyId, role, content, now);
  }

  getContext(skyId: string): ChatMessage[] {
    const rows = this.storage.getContext(skyId, MAX_MESSAGES_IN_CONTEXT);
    return rows.map((r) => ({ role: r.role as ChatMessage["role"], content: r.content }));
  }

  deleteSky(id: string): void {
    this.storage.deleteSky(id);
  }

  archiveSky(id: string): void {
    this.storage.archiveSky(id);
  }
}
