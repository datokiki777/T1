import { useSyncExternalStore } from "react";
import { en, type TranslationKey } from "./locales/en";
import { translate, type Dictionary, type Params } from "./translate";

export type { TranslationKey } from "./locales/en";

export type Locale = "en";

export const LOCALES: { id: Locale; label: string }[] = [{ id: "en", label: "English" }];

const DICTIONARIES: Record<Locale, Dictionary> = { en };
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

/** Translate outside React (stores, dialogs, exports). */
export function t(key: TranslationKey, params?: Params): string {
  return translate(DICTIONARIES, FALLBACK, current, key, params);
}

/** Translate in a component; re-renders it when the language changes. */
export function useT(): typeof t {
  useSyncExternalStore(subscribe, getLocale);
  return t;
}
