/**
 * Switches that change how the totals are counted. Every calculation takes
 * `options` as its last parameter and defaults to DEFAULT_CALC_OPTIONS, so the
 * app counts exactly as before until a switch is wired to the Settings screen
 * ("How it's calculated" window, see calcRules.ts) and stored with the settings.
 *
 * Adding a switch later = add the flag here, honour it in calc.ts, give the
 * matching rule in calcRules.ts an `option: "<flag>"`. Nothing else changes.
 */
export interface CalcOptions {
  /** Clients marked "Wrong" are left out of every total. */
  excludeWrongRows: boolean;
}

export const DEFAULT_CALC_OPTIONS: CalcOptions = {
  excludeWrongRows: true,
};
