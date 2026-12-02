/**
 * How long the app may be out of sight before the amounts are hidden again.
 * Shorter than this (a quick switch to another app) leaves them as they
 * were; longer — or a fresh launch, which always starts hidden — hides them.
 */
export const AMOUNTS_AUTO_HIDE_AFTER_MS = 2 * 60 * 1000;

/** True when the app has been away from the screen for longer than the grace period. */
export function shouldHideAmountsAfterAbsence(
  leftAt: number | null,
  now: number,
  graceMs: number = AMOUNTS_AUTO_HIDE_AFTER_MS
): boolean {
  if (leftAt === null) return false;
  return now - leftAt > graceMs;
}
