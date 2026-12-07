/**
 * Pure translation core (no React, no global state) so it can be tested with
 * tiny fake dictionaries. The app wires the real dictionaries in `index.ts`.
 *
 * Message syntax:
 *  - `{name}` placeholders are replaced from `params`.
 *  - Plurals: a key with variants `base_one` / `base_other` (… `_few`, `_many`,
 *    `_zero`, `_two` where the language needs them) is called as
 *    `t("base", { count })`. The variant comes from `Intl.PluralRules`; a
 *    language without that exact variant falls back to its `_other`.
 */
export type Dictionary = Readonly<Record<string, string>>;
export type Params = Readonly<Record<string, string | number>>;

const PLURAL_SUFFIXES = ["zero", "one", "two", "few", "many", "other"] as const;

export function interpolate(message: string, params?: Params): string {
  if (!params) return message;
  return message.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in params ? String(params[name]) : whole
  );
}

/** Which `_variant` a count uses in a language. */
export function pluralCategory(locale: string, count: number): (typeof PLURAL_SUFFIXES)[number] {
  try {
    return new Intl.PluralRules(locale).select(count) as (typeof PLURAL_SUFFIXES)[number];
  } catch {
    return count === 1 ? "one" : "other";
  }
}

function lookup(dict: Dictionary, key: string, params: Params | undefined, locale: string): string | undefined {
  if (key in dict) return dict[key];
  if (params && typeof params.count === "number") {
    const exact = `${key}_${pluralCategory(locale, params.count)}`;
    if (exact in dict) return dict[exact];
    const other = `${key}_other`;
    if (other in dict) return dict[other];
  }
  return undefined;
}

/**
 * Looks `key` up in the active language, then in the fallback language
 * (English), and as a last resort returns the key itself so a missing string
 * is visible rather than blank.
 */
export function translate(
  dictionaries: Readonly<Record<string, Dictionary>>,
  fallbackLocale: string,
  locale: string,
  key: string,
  params?: Params
): string {
  const message =
    lookup(dictionaries[locale] ?? {}, key, params, locale) ??
    lookup(dictionaries[fallbackLocale] ?? {}, key, params, fallbackLocale) ??
    key;
  return interpolate(message, params);
}

/** `{name}` placeholders used by a message (for consistency checks). */
export function placeholdersOf(message: string): string[] {
  return [...new Set([...message.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort();
}

/** Every key a dictionary defines, with plural variants folded to their base. */
export function baseKeysOf(dict: Dictionary): string[] {
  const suffix = new RegExp(`_(${PLURAL_SUFFIXES.join("|")})$`);
  return [...new Set(Object.keys(dict).map((k) => k.replace(suffix, "")))].sort();
}
