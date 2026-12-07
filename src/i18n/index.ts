import { useSyncExternalStore } from "react";
import { en, type TranslationKey } from "./locales/en";
import { ka, kaGlossary } from "./locales/ka";
import { translate, type Dictionary, type Params } from "./translate";

export type { TranslationKey } from "./locales/en";

export type Locale = "en" | "ka";

export const LOCALES: { id: Locale; label: string }[] = [
  { id: "en", label: "English" },
  { id: "ka", label: "ქართული" },
];

/** BCP-47 tag used for dates/numbers/weekday names (Intl) per language. */
const INTL_TAGS: Record<Locale, string> = { en: "en-US", ka: "ka-GE" };

const DICTIONARIES: Record<Locale, Dictionary> = { en, ka };
const FALLBACK: Locale = "en";
const STORAGE_KEY = "app-language";

function readStored(): Locale {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    return LOCALES.some((l) => l.id === v) ? (v as Locale) : FALLBACK;
  } catch {
    return FALLBACK;
  }
}

let current: Locale = typeof window === "undefined" ? FALLBACK : readStored();
// Apply the remembered language to <html lang> at startup too (CSS uses :lang(ka)).
if (typeof document !== "undefined") document.documentElement.lang = current;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getLocale(): Locale {
  return current;
}

export function setLocale(locale: Locale): void {
  if (locale === current) return;
  current = locale;
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    /* not remembered, still applied */
  }
  if (typeof document !== "undefined") document.documentElement.lang = locale;
  listeners.forEach((l) => l());
}

export function intlTag(): string {
  return INTL_TAGS[current];
}

/** Translate outside React (stores, dialogs, exports). */
export function t(key: TranslationKey, params?: Params): string {
  return translate(DICTIONARIES, FALLBACK, current, key, params);
}

/** Translate in a component; re-renders it when the language changes. */
export function useT(): typeof t {
  useSyncExternalStore(subscribe, getLocale);
  return t;
}

/** The English text of a key — used as the size template for fixed-size controls. */
export function tEn(key: TranslationKey, params?: Params): string {
  return translate(DICTIONARIES, FALLBACK, "en", key, params);
}

/** Abbreviations a translator wrote by hand: short form -> full word. */
const GLOSSARIES: Partial<Record<Locale, Record<string, string>>> = { ka: kaGlossary };

export function getHandGlossary(locale: Locale = current): { shown: string; full: string }[] {
  return Object.entries(GLOSSARIES[locale] ?? {}).map(([shown, full]) => ({ shown, full }));
}
