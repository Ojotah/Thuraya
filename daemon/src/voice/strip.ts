// Speech preparation (THURAYA-PLAN.md Phase 2): what the model WRITES is not what the
// voice SAYS. Before any text reaches a TTS engine (daemon endpoint mode here; the client
// mirrors this for browser speechSynthesis) we strip:
//   • think/reasoning tags — private chain-of-thought must never be spoken aloud;
//   • code fences — code is shown in a star, not read character-by-character;
//   • markdown decoration (headings, emphasis, links, list bullets) — speech wants prose.
// Deterministic text processing only — no model call (invariant #10).

const THINK_TAGS = /<\s*(think|thinking|reasoning|thought|scratchpad)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
/** An unclosed think tag (a model cut off mid-thought) swallows the rest of the text. */
const OPEN_THINK = /<\s*(think|thinking|reasoning|thought|scratchpad)\b[^>]*>[\s\S]*$/i;

export function stripForSpeech(text: string): string {
  let out = text.replace(THINK_TAGS, " ").replace(OPEN_THINK, " ");
  // Code blocks: name the omission instead of reading symbols aloud.
  out = out.replace(/```[\s\S]*?```/g, " ");
  out = out.replace(/`([^`\n]+)`/g, "$1");
  // Markdown links/images: keep the human text, drop the URL.
  out = out.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1");
  // Headings, emphasis, list bullets, blockquotes, tables, horizontal rules.
  out = out.replace(/^#{1,6}\s+/gm, "");
  out = out.replace(/(\*\*|__|\*|_|~~)(.*?)\1/g, "$2");
  out = out.replace(/^\s*[-*+•]\s+/gm, "");
  out = out.replace(/^\s*\d+[.)]\s+/gm, "");
  out = out.replace(/^\s*>\s?/gm, "");
  out = out.replace(/^\s*\|.*\|\s*$/gm, " ");
  out = out.replace(/^[-=_*]{3,}\s*$/gm, " ");
  // Collapse the leftover whitespace into speakable prose (paragraph breaks become pauses).
  return out.replace(/\s*\n\s*\n\s*/g, ". ").replace(/\s+/g, " ").trim();
}
