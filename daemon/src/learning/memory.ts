// Memory auto-capture + review/edit panel backend (§3.8). Persistent, cross-sky, editable
// memory: capture() appends an item, list()/edit()/delete() back the review panel. This module
// is intentionally storage-only — it does not decide WHAT to remember (that's a suggestion, see
// suggest.ts's "remember" kind, applied only after user confirmation) or do retrieval/RAG
// (§13.5, a later concern) — just the durable, user-editable record §3.8 describes as "a small
// local DB, not stuffed into every prompt".
//
// §3.8 also calls for this to be "encrypted at rest" long-term; no crypto dependency is
// available offline in this phase, so this stores plaintext JSON under the same data dir as
// everything else and documents the gap — see the phase report for the note.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";

export type MemoryType = "preference" | "fact" | "procedure";

export interface MemoryItem {
  id: string;
  type: MemoryType;
  text: string;
  /** Where this memory came from — lets the panel show provenance (§3.8). */
  source: "auto-capture" | "user" | "suggestion";
  sessionId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MemoryCaptureInput {
  type: MemoryType;
  text: string;
  source?: MemoryItem["source"];
  sessionId?: string | null;
}

export const DEFAULT_MEMORY_PATH = join(homedir(), ".local/share/thuraya/memory.json");

export class MemoryStore {
  private items: MemoryItem[] = [];

  constructor(private path: string = DEFAULT_MEMORY_PATH) {
    this.load();
  }

  private load(): void {
    if (!existsSync(this.path)) {
      this.items = [];
      return;
    }
    try {
      const raw = JSON.parse(readFileSync(this.path, "utf8"));
      this.items = Array.isArray(raw) ? raw : [];
    } catch {
      this.items = [];
    }
  }

  private persist(): void {
    const dir = dirname(this.path);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(this.path, JSON.stringify(this.items, null, 2), "utf8");
  }

  /** Auto-capture (or explicit-add) a memory item. Always appends — never silently merges or
   *  overwrites, so the review panel shows a truthful history; dedup/consolidation is a
   *  separate, explicit local-only pass (§13.10), not done implicitly here. */
  capture(input: MemoryCaptureInput): MemoryItem {
    const now = new Date().toISOString();
    const item: MemoryItem = {
      id: `mem-${randomUUID()}`,
      type: input.type,
      text: input.text,
      source: input.source ?? "auto-capture",
      sessionId: input.sessionId ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.items.push(item);
    this.persist();
    return item;
  }

  list(filter?: { type?: MemoryType; sessionId?: string | null }): MemoryItem[] {
    let out = [...this.items];
    if (filter?.type) out = out.filter((i) => i.type === filter.type);
    if (filter?.sessionId !== undefined) out = out.filter((i) => i.sessionId === filter.sessionId);
    return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  get(id: string): MemoryItem | null {
    return this.items.find((i) => i.id === id) ?? null;
  }

  /** Edit a memory item's text and/or type. Returns null if the id doesn't exist. */
  edit(id: string, patch: { text?: string; type?: MemoryType }): MemoryItem | null {
    const item = this.items.find((i) => i.id === id);
    if (!item) return null;
    if (patch.text !== undefined) item.text = patch.text;
    if (patch.type !== undefined) item.type = patch.type;
    item.updatedAt = new Date().toISOString();
    this.persist();
    return item;
  }

  delete(id: string): boolean {
    const before = this.items.length;
    this.items = this.items.filter((i) => i.id !== id);
    if (this.items.length !== before) this.persist();
    return this.items.length !== before;
  }

  /**
   * Phase 4 — near-free keyword recall (§13.10: local heuristics, never the paid brain).
   * Scores each item by shared word overlap with the query (Arabic + Latin tokens, length ≥ 3),
   * with a small recency bonus. This is the SINGLE cross-sky data channel (Phase 1 boundary):
   * a sky learns about other skies only through what was remembered here.
   */
  recall(query: string, limit = 5): Array<MemoryItem & { score: number }> {
    const tokens = tokenize(query);
    if (tokens.size === 0) return [];
    const now = Date.now();
    const scored = this.items
      .map((item) => {
        const itemTokens = tokenize(item.text);
        let overlap = 0;
        for (const t of tokens) if (itemTokens.has(t)) overlap++;
        if (overlap === 0) return null;
        const ageDays = Math.max(0, (now - Date.parse(item.updatedAt)) / 86_400_000);
        const recency = 1 / (1 + ageDays / 30); // gentle: month-old ≈ half weight
        return { ...item, score: overlap + 0.5 * recency };
      })
      .filter((x): x is MemoryItem & { score: number } => x !== null);
    return scored.sort((a, b) => b.score - a.score).slice(0, limit);
  }
}

/** Unicode-aware tokenizer: keeps Arabic and Latin words, drops short/stop tokens. */
function tokenize(s: string): Set<string> {
  const words = s.toLowerCase().match(/[\p{Script=Arabic}\p{L}\p{N}]{3,}/gu) ?? [];
  return new Set(words);
}
