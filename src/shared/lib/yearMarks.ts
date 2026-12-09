import { parseDateOnly } from "./dates";
import type { Period } from "../types/domain";

/*
 * Display-only helpers for the year markers in the period lists. They live in their
 * own file on purpose: dates.ts feeds the calculation fingerprint, and nothing here
 * affects any number.
 */

/** The year a period belongs to: the year it STARTS in (a period that crosses
 * New Year counts for the year it began). Undated periods have none. */
export function getPeriodYear(period: Pick<Period, "fromDate">): number | null {
  return parseDateOnly(period.fromDate)?.getFullYear() ?? null;
}

/**
 * For a date-sorted list of periods: where a new year begins. Returns the id of
 * each period that starts a later year than the one before it, mapped to that
 * year. Empty when the list sits inside one year, so a single-year list stays clean.
 */
export function getYearBreaks(periods: Array<Pick<Period, "id" | "fromDate">>): Map<string, number> {
  const breaks = new Map<string, number>();
  let previous: number | null = null;
  for (const p of periods) {
    const year = getPeriodYear(p);
    if (year === null) continue;
    if (previous !== null && year !== previous) breaks.set(p.id, year);
    previous = year;
  }
  return breaks;
}

/** The year to show on a period's faint chip: only for years other than the current one. */
export function getOldYearLabel(period: Pick<Period, "fromDate">, now: Date = new Date()): number | null {
  return olderYearOrNull(getPeriodYear(period), now);
}

/** The year itself when it is not the current one, otherwise null. */
export function olderYearOrNull(year: number | null, now: Date = new Date()): number | null {
  return year !== null && year !== now.getFullYear() ? year : null;
}
