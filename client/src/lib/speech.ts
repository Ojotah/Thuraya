// Client-side speech preparation (Phase 2) — the browser-TTS twin of the daemon's
// voice/strip.ts: before speechSynthesis speaks a reply, think/reasoning tags, code
// fences and markdown decoration are stripped so speech is clean prose. Kept in sync
// with the daemon rules (the daemon strips for endpoint TTS; the client for browser TTS).

const THINK_TAGS = /<\s*(think|thinking|reasoning|thought|scratchpad)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const OPEN_THINK = /<\s*(think|thinking|reasoning|thought|scratchpad)\b[^>]*>[\s\S]*$/i;

export function stripForSpeech(text: string): string {
  let out = text.replace(THINK_TAGS, " ").replace(OPEN_THINK, " ");
  out = out.replace(/```[\s\S]*?```/g, " ");
  out = out.replace(/`([^`\n]+)`/g, "$1");
  out = out.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1");
  out = out.replace(/^#{1,6}\s+/gm, "");
  out = out.replace(/(\*\*|__|\*|_|~~)(.*?)\1/g, "$2");
  out = out.replace(/^\s*[-*+•]\s+/gm, "");
  out = out.replace(/^\s*\d+[.)]\s+/gm, "");
  out = out.replace(/^\s*>\s?/gm, "");
  out = out.replace(/^\s*\|.*\|\s*$/gm, " ");
  out = out.replace(/^[-=_*]{3,}\s*$/gm, " ");
  return out.replace(/\s*\n\s*\n\s*/g, ". ").replace(/\s+/g, " ").trim();
}
