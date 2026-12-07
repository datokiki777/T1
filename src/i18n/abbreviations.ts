import type { Locale, TranslationKey } from "./index";

/**
 * Remembers which labels had to be cut short on THIS device (the cut depends
 * on the phone's font and size), so Settings can explain them. Filled in by
 * FixedLabel while the app runs; kept in localStorage so labels seen on any
 * screen stay known.
 */
const STORAGE_KEY = "fixed-label-cuts";

type Cut = { full: string; shown: string };
type Store = Record<string, Record<string, Cut>>;

function read(): Store {
  try {
    return JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}") as Store;
  } catch {
    return {};
  }
}

function write(store: Store): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* best effort only */
  }
}

export function reportLabel(locale: Locale, key: string, full: string, shown: string): void {
  const store = read();
  const cuts = (store[locale] ??= {});
  const old = cuts[key];
  if (full !== shown) {
    if (old?.full === full && old.shown === shown) return;
    cuts[key] = { full, shown };
    write(store);
  } else if (old) {
    delete cuts[key];
    write(store);
  }
}

/** Cuts recorded for a language, still matching the current dictionary text. */
export function getRecordedCuts(
  locale: Locale,
  current: (key: TranslationKey) => string
): { shown: string; full: string }[] {
  const cuts = read()[locale] ?? {};
  return Object.entries(cuts)
    .filter(([key, c]) => current(key as TranslationKey) === c.full)
    .map(([, c]) => ({ shown: c.shown, full: c.full }));
}
