// Numeral shaping (§15.3 + NUMERAL RULE). Arabic-Indic digits (٠١٢٣) inside Arabic UI copy;
// Western digits inside --th-mono technical strings (hashes, code, sizes, units). The
// `numerals` config setting is "auto" | "arabic" | "western"; "auto" follows the language
// (Arabic-Indic when Arabic) — never mixing scripts within one phrase. (MASTER-SPEC D16.)

export type NumeralMode = "auto" | "arabic" | "western";

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** Map every ASCII digit in a string to its Arabic-Indic glyph. */
export function toArabicIndic(s: string): string {
  return s.replace(/\d/g, (d) => AR_DIGITS[+d]);
}

/** Resolve whether Arabic-Indic digits should be used. */
function useArabic(mode: NumeralMode, lang: "ar" | "en"): boolean {
  if (mode === "arabic") return true;
  if (mode === "western") return false;
  return lang === "ar"; // auto
}

export interface FmtOpts {
  numerals?: NumeralMode;
  lang?: "ar" | "en";
  /** Technical/mono string — stays Western regardless (hashes, sizes, code). */
  mono?: boolean;
}

/** Format a number/string for display, applying the numeral rule. */
export function fmt(n: number | string, opts: FmtOpts = {}): string {
  const { numerals = "auto", lang = "ar", mono = false } = opts;
  const s = typeof n === "number" ? String(n) : n;
  if (mono) return s; // mono technical strings stay Western
  return useArabic(numerals, lang) ? toArabicIndic(s) : s;
}

/** Elapsed time, Claude-style. AR: «منذ ٥د ٤١ث» · EN: "5m 41s". */
export function formatElapsed(seconds: number, opts: FmtOpts = {}): string {
  const { lang = "ar" } = opts;
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (lang === "ar") {
    const body = m > 0 ? `${m}د ${s}ث` : `${s}ث`;
    return `منذ ${fmt(body, { ...opts, lang })}`;
  }
  const body = m > 0 ? `${m}m ${s}s` : `${s}s`;
  return fmt(body, { ...opts, lang });
}

/** Honest ETA — null → indeterminate. AR: «المتبقي ~٤٥ث» · EN: "~45s left". */
export function formatEta(seconds: number | null, opts: FmtOpts = {}): string | null {
  if (seconds == null || !isFinite(seconds) || seconds < 0) return null;
  const { lang = "ar" } = opts;
  const total = Math.ceil(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (lang === "ar") {
    const body = m > 0 ? `~${m}د ${s}ث` : `~${s}ث`;
    return `المتبقي ${fmt(body, { ...opts, lang })}`;
  }
  const body = m > 0 ? `~${m}m ${s}s` : `~${s}s`;
  return `${fmt(body, { ...opts, lang })} left`;
}

/** Percentage readout (e.g. slider / progress), numeral-shaped. */
export function formatPercent(pct: number, opts: FmtOpts = {}): string {
  const { lang = "ar" } = opts;
  const v = Math.round(pct);
  return lang === "ar" ? `${fmt(v, opts)}٪` : `${fmt(v, opts)}%`;
}
