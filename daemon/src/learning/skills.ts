// Phase 4 — user-authored skills (§5 Phase 4 "memory & skills"). A skill is one local
// markdown file under the skills dir: first line `# <name>`, an optional `> description`
// blockquote, then the instructions. The orchestrator injects a MATCHED skill's body into the
// system prompt (near-free keyword matching — §13.10, never the paid brain); the model can
// also list/read/save skills as tools. Nothing here executes — a skill is instructions the
// user wrote for their own assistant, applied as prompt context only.
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";

export interface Skill {
  name: string;
  description: string;
  body: string;
  file: string;
}

export const DEFAULT_SKILLS_DIR = join(homedir(), ".local/share/thuraya/skills");

const NAME_RE = /^[a-z0-9؀-ۿ][a-z0-9؀-ۿ _-]{0,63}$/i;

export class SkillsStore {
  constructor(readonly dir: string = DEFAULT_SKILLS_DIR) {}

  list(): Skill[] {
    if (!existsSync(this.dir)) return [];
    const out: Skill[] = [];
    for (const f of readdirSync(this.dir).filter((f) => f.endsWith(".md")).sort()) {
      const skill = this.read(join(this.dir, f));
      if (skill) out.push(skill);
    }
    return out;
  }

  get(name: string): Skill | null {
    return this.list().find((s) => s.name.toLowerCase() === name.toLowerCase()) ?? null;
  }

  save(name: string, description: string, body: string): Skill {
    if (!NAME_RE.test(name)) throw new Error(`Invalid skill name: "${name}" (letters/digits/dash/underscore, max 64).`);
    if (!existsSync(this.dir)) mkdirSync(this.dir, { recursive: true });
    const file = join(this.dir, `${name.toLowerCase().replace(/\s+/g, "-")}.md`);
    const content = `# ${name}\n\n> ${description.replace(/\n/g, " ")}\n\n${body.trim()}\n`;
    writeFileSync(file, content, "utf8");
    return { name, description, body: body.trim(), file };
  }

  delete(name: string): boolean {
    const skill = this.get(name);
    if (!skill) return false;
    unlinkSync(skill.file);
    return true;
  }

  /** Near-free keyword match of a request against skill names + descriptions. */
  match(text: string, limit = 2): Skill[] {
    const tokens = new Set(text.toLowerCase().match(/[\p{Script=Arabic}\p{L}\p{N}]{3,}/gu) ?? []);
    if (tokens.size === 0) return [];
    return this.list()
      .map((s) => {
        const hay = new Set(`${s.name} ${s.description}`.toLowerCase().match(/[\p{Script=Arabic}\p{L}\p{N}]{3,}/gu) ?? []);
        let score = 0;
        for (const t of tokens) if (hay.has(t)) score++;
        return { s, score };
      })
      .filter((x) => x.score >= 2) // one shared word is noise; two is intent
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((x) => x.s);
  }

  private read(file: string): Skill | null {
    try {
      const raw = readFileSync(file, "utf8");
      const name = raw.match(/^#\s+(.+)$/m)?.[1]?.trim();
      if (!name) return null;
      const description = raw.match(/^>\s+(.+)$/m)?.[1]?.trim() ?? "";
      const body = raw
        .replace(/^#\s+.+$/m, "")
        .replace(/^>\s+.+$/m, "")
        .trim();
      return { name, description, body, file };
    } catch {
      return null;
    }
  }
}
