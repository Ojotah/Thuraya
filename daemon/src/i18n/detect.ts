// Per-turn request-language detection (THURAYA-PLAN.md Phase 2). A near-free script
// heuristic (invariant #10: local, never the paid brain) that drives two things:
//   • the reply language directive added to the system prompt for this turn, and
//   • the star ARRANGEMENT direction — Arabic → first star to the RIGHT, arranging
//     right-to-left; English → mirrored (§1.4). Direction and numerals flip together
//     on the client; technical strings stay LTR there.
// Detection is per REQUEST, not per sky: a bilingual user can switch languages
// mid-sky and the sky follows them. The last detected language is persisted on the
// sky (additive column) so a resuming client restores its arrangement direction.

export type TurnDirection = "rtl" | "ltr";

export interface DetectedLanguage {
  lang: string;
  dir: TurnDirection;
  /** How sure the heuristic is (share of strong-script characters). 0..1. */
  confidence: number;
}

/** Scripts written right-to-left that Thuraya can meet today. Arabic-first (§ invariant #12). */
const RTL_LANGS = new Set(["ar", "fa", "ur", "he"]);

export function directionFor(lang: string): TurnDirection {
  return RTL_LANGS.has(lang.toLowerCase().split("-")[0]) ? "rtl" : "ltr";
}

/**
 * Detect the request language from its script. Counts Arabic-block vs Latin letters
 * (digits/punctuation/whitespace are neutral — "٣ items" or a pasted hash must not
 * flip the result on its own). Ties and empty text fall back to the configured
 * primary language. Deterministic and offline.
 */
export function detectLanguage(text: string, enabled: string[] = ["ar", "en"], primary = "ar"): DetectedLanguage {
  const arabic = (text.match(/[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/g) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  const strong = arabic + latin;

  const fallback = enabled.includes(primary) ? primary : (enabled[0] ?? "en");
  if (strong === 0) return { lang: fallback, dir: directionFor(fallback), confidence: 0 };

  // Arabic wins ties and mixed text with any meaningful Arabic share: an Arabic
  // request quoting an English term ("افتح star الحالة") is still an Arabic request.
  const lang = arabic * 2 >= latin && enabled.includes("ar") ? "ar" : latin > 0 && enabled.includes("en") ? "en" : fallback;
  const share = lang === "ar" ? arabic / strong : latin / strong;
  return { lang, dir: directionFor(lang), confidence: Math.min(1, share) };
}
