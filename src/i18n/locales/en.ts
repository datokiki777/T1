/**
 * English — the source of truth. Every UI string lives here under a stable
 * key; other languages are checked against this file (types + a test), so a
 * missing or mismatched translation is caught automatically.
 *
 * Key naming: `area.what` (e.g. `common.ok`, `settings.theme`). Plurals use
 * `_one` / `_other` variants and are called with `t("area.what", { count })`.
 */
export const en = {
  "common.ok": "OK",
  "common.cancel": "Cancel",
} as const;

export type MessageKey = keyof typeof en;

/** Keys that are really plural groups (`foo_one` / `foo_other` → `foo`). */
type PluralBase<K extends string> = K extends `${infer B}_other` ? B : never;
export type PluralKey = PluralBase<MessageKey>;
export type TranslationKey = MessageKey | PluralKey;
