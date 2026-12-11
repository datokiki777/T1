import type { ClientRow, Group, Period } from "../types/domain";
import { computeMarkedClientsCount, computePeriodTotals } from "./calc";
import { getDurationMonthsDays, getPeriodsDateRange } from "./dates";

/**
 * Per-car statistics for the Overview card. A period's `carNumber` is free
 * text, so cars are matched by a normalised key (trimmed, single-spaced,
 * upper-case) — "108", " 108 " and "bw-108"/"BW-108" are the same car.
 * Cars are looked up across EVERY group, active and archived. Periods with no
 * car number are not part of any car.
 *
 * To add a figure to the car view: extend CarStats + computeCarStats here,
 * then render it in features/overview/CarStatsView.tsx.
 */
export function carKey(raw: string | null | undefined): string {
  return (raw ?? "").trim().replace(/\s+/g, " ").toUpperCase();
}

export interface CarOption {
  key: string;
  /** How the number is written on its most recent period. */
  label: string;
  periodCount: number;
  /** Latest period date (ISO) — used to order cars, newest first. */
  lastDate: string;
}

function periodSortDate(p: Period): string {
  return p.toDate ?? p.fromDate ?? "";
}

/** Every distinct car across the given periods, most recently used first. */
export function listCars(periods: Period[]): CarOption[] {
  const byKey = new Map<string, CarOption & { _stamp: number }>();
  for (const p of periods) {
    const key = carKey(p.carNumber);
    if (!key) continue;
    const date = periodSortDate(p);
    const cur = byKey.get(key);
    if (!cur) {
      byKey.set(key, { key, label: (p.carNumber ?? "").trim(), periodCount: 1, lastDate: date, _stamp: p.updatedAt });
    } else {
      cur.periodCount++;
      if (date > cur.lastDate || (date === cur.lastDate && p.updatedAt > cur._stamp)) {
        cur.lastDate = date;
        cur.label = (p.carNumber ?? "").trim();
        cur._stamp = p.updatedAt;
      }
    }
  }
  return [...byKey.values()]
    .sort((a, b) => (a.lastDate < b.lastDate ? 1 : a.lastDate > b.lastDate ? -1 : a.key.localeCompare(b.key)))
    .map(({ _stamp, ...opt }) => opt);
}

export function periodsForCar(periods: Period[], key: string): Period[] {
  return periods.filter((p) => carKey(p.carNumber) === key);
}

export interface CarStats {
  periodCount: number;
  min: Date | null;
  max: Date | null;
  duration: { months: number; days: number } | null;
  clientsCount: number;
  totals: { amount: number; expense: number; myEur: number };
}

export function computeCarStats(
  groups: Group[],
  periods: Period[],
  rows: ClientRow[],
  key: string
): CarStats {
  const carPeriods = periodsForCar(periods, key);
  const ids = new Set(carPeriods.map((p) => p.id));
  const carRows = rows.filter((r) => ids.has(r.periodId));
  const { min, max } = getPeriodsDateRange(carPeriods);
  const groupById = new Map(groups.map((g) => [g.id, g]));

  const totals = { amount: 0, expense: 0, myEur: 0 };
  for (const p of carPeriods) {
    const group = groupById.get(p.groupId);
    if (!group) continue;
    const t = computePeriodTotals(p, rows, 0);
    totals.amount += t.amount;
    totals.expense += t.expense;
    totals.myEur += t.myEur;
  }

  return {
    periodCount: carPeriods.length,
    min,
    max,
    duration: min && max ? getDurationMonthsDays(min, max) : null,
    clientsCount: computeMarkedClientsCount(carRows),
    totals,
  };
}
