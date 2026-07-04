// i18n scaffold (§15.3): Arabic is the primary/default language, English is secondary. Message
// catalogs only — no hardcoded UI strings. Language is a runtime switch, stored per-device
// (localStorage), and drives both the translated text and the document's RTL/LTR direction.
"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import ar from "./ar.json";
import en from "./en.json";
import { fmt } from "../lib/numerals.ts";

export type Lang = "ar" | "en";
export type Dir = "rtl" | "ltr";

const catalogs: Record<Lang, Record<string, string>> = { ar, en };
const STORAGE_KEY = "thuraya.lang";

export function dirFor(lang: Lang): Dir {
  return lang === "ar" ? "rtl" : "ltr";
}

interface I18nContextValue {
  lang: Lang;
  dir: Dir;
  t: (key: string, vars?: Record<string, string | number>) => string;
  setLang: (l: Lang) => void;
  /** Numeral-shape a value for the active language (NUMERAL RULE, §15.3). Pass mono:true
      to keep it Western for technical strings (hashes, sizes, code). */
  num: (n: number | string, mono?: boolean) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  // Arabic first, per §15.3 — matches the server-rendered <html lang="ar" dir="rtl"> default,
  // so there is no RTL/LTR flash for the (default) Arabic-reading user.
  const [lang, setLangState] = useState<Lang>("ar");

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "ar" || stored === "en") setLangState(stored);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dirFor(lang);
  }, [lang]);

  const setLang = (l: Lang) => {
    setLangState(l);
    window.localStorage.setItem(STORAGE_KEY, l);
  };

  const num = (n: number | string, mono = false): string => fmt(n, { numerals: "auto", lang, mono });

  const t = (key: string, vars?: Record<string, string | number>): string => {
    let s = catalogs[lang][key] ?? catalogs.en[key] ?? key;
    // Interpolate {vars}; numeric values are numeral-shaped for the active language.
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, typeof v === "number" ? num(v) : String(v));
    return s;
  };

  return <I18nContext.Provider value={{ lang, dir: dirFor(lang), t, setLang, num }}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const v = useContext(I18nContext);
  if (!v) throw new Error("useI18n() called outside <I18nProvider>");
  return v;
}

/** Exposed for the verify:p4 static check — catalogs must stay key-complete in both languages. */
export const catalogKeys = { ar: Object.keys(ar), en: Object.keys(en) };
