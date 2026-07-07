// Phase 4 — the personal-information store behind the notes / tasks / calendar stars and the
// ambient notes/todos/calendar widgets. Same durable-JSON pattern as learning/memory.ts: one
// small local file, append/edit/delete, no cloud. Cross-sky BY DESIGN like memory — notes and
// tasks belong to the user, not to a workspace (the sky-isolation boundary reserves cross-sky
// LIVE state; durable user data layers like this one and memory are the sanctioned shared layer).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";

export interface PimNote {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface PimTodo {
  id: string;
  text: string;
  done: boolean;
  due?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PimEvent {
  id: string;
  title: string;
  /** ISO date or datetime. */
  start: string;
  end?: string | null;
  location?: string | null;
  createdAt: string;
}

interface PimData {
  notes: PimNote[];
  todos: PimTodo[];
  events: PimEvent[];
}

export const DEFAULT_PIM_PATH = join(homedir(), ".local/share/thuraya/pim.json");

export class PimStore {
  private data: PimData = { notes: [], todos: [], events: [] };

  constructor(readonly path: string = DEFAULT_PIM_PATH) {
    this.load();
  }

  private load(): void {
    if (!existsSync(this.path)) return;
    try {
      const raw = JSON.parse(readFileSync(this.path, "utf8")) as Partial<PimData>;
      this.data = {
        notes: Array.isArray(raw.notes) ? raw.notes : [],
        todos: Array.isArray(raw.todos) ? raw.todos : [],
        events: Array.isArray(raw.events) ? raw.events : [],
      };
    } catch {
      this.data = { notes: [], todos: [], events: [] };
    }
  }

  private persist(): void {
    const dir = dirname(this.path);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(this.path, JSON.stringify(this.data, null, 2), "utf8");
  }

  // ── notes ──
  addNote(title: string, body: string): PimNote {
    const now = new Date().toISOString();
    const note: PimNote = { id: `note-${randomUUID()}`, title, body, createdAt: now, updatedAt: now };
    this.data.notes.push(note);
    this.persist();
    return note;
  }
  listNotes(): PimNote[] {
    return [...this.data.notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  editNote(id: string, patch: { title?: string; body?: string }): PimNote | null {
    const n = this.data.notes.find((x) => x.id === id);
    if (!n) return null;
    if (patch.title !== undefined) n.title = patch.title;
    if (patch.body !== undefined) n.body = patch.body;
    n.updatedAt = new Date().toISOString();
    this.persist();
    return n;
  }
  deleteNote(id: string): boolean {
    const before = this.data.notes.length;
    this.data.notes = this.data.notes.filter((x) => x.id !== id);
    if (this.data.notes.length !== before) this.persist();
    return this.data.notes.length !== before;
  }

  // ── todos ──
  addTodo(text: string, due?: string | null): PimTodo {
    const now = new Date().toISOString();
    const todo: PimTodo = { id: `todo-${randomUUID()}`, text, done: false, due: due ?? null, createdAt: now, updatedAt: now };
    this.data.todos.push(todo);
    this.persist();
    return todo;
  }
  listTodos(includeDone = true): PimTodo[] {
    const out = includeDone ? [...this.data.todos] : this.data.todos.filter((t) => !t.done);
    return out.sort((a, b) => Number(a.done) - Number(b.done) || b.updatedAt.localeCompare(a.updatedAt));
  }
  toggleTodo(id: string, done?: boolean): PimTodo | null {
    const t = this.data.todos.find((x) => x.id === id);
    if (!t) return null;
    t.done = done ?? !t.done;
    t.updatedAt = new Date().toISOString();
    this.persist();
    return t;
  }
  deleteTodo(id: string): boolean {
    const before = this.data.todos.length;
    this.data.todos = this.data.todos.filter((x) => x.id !== id);
    if (this.data.todos.length !== before) this.persist();
    return this.data.todos.length !== before;
  }

  // ── events ──
  addEvent(title: string, start: string, opts?: { end?: string | null; location?: string | null }): PimEvent {
    const ev: PimEvent = {
      id: `ev-${randomUUID()}`,
      title,
      start,
      end: opts?.end ?? null,
      location: opts?.location ?? null,
      createdAt: new Date().toISOString(),
    };
    this.data.events.push(ev);
    this.persist();
    return ev;
  }
  listEvents(range?: { from?: string; to?: string }): PimEvent[] {
    let out = [...this.data.events];
    if (range?.from) out = out.filter((e) => e.start >= range.from!);
    if (range?.to) out = out.filter((e) => e.start <= range.to!);
    return out.sort((a, b) => a.start.localeCompare(b.start));
  }
  deleteEvent(id: string): boolean {
    const before = this.data.events.length;
    this.data.events = this.data.events.filter((x) => x.id !== id);
    if (this.data.events.length !== before) this.persist();
    return this.data.events.length !== before;
  }
}
