import { daysBetweenInclusive, formatDateForRange, parseDateOnly, startOfDay } from "./dates";

/**
 * Whether a client's visit (a start date and/or a number of days) fits
 * inside its period's date range. Returns a human-readable explanation of
 * the problem, or null when it fits (or when there is nothing to compare:
 * no valid period range, or neither date nor days set).
 */
export function getVisitProblem(opts: {
  periodFrom: Date | null;
  periodTo: Date | null;
  visitDate: Date | null;
  visitDays: number | null;
}): string | null {
  const { periodFrom: from, periodTo: to, visitDate: date, visitDays: days } = opts;
  if (!from || !to || to < from) return null;
  const periodText = `${formatDateForRange(from)} → ${formatDateForRange(to)}`;

  if (date) {
    const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + Math.max(1, days ?? 1) - 1);
    if (date < from || end > to) {
      return `This client's days (${formatDateForRange(date)} → ${formatDateForRange(end)}) go outside the period (${periodText}).`;
    }
    return null;
  }
  if (days && days > daysBetweenInclusive(from, to)) {
    return `This client has ${days} days, but the period (${periodText}) is only ${daysBetweenInclusive(from, to)} days long.`;
  }
  return null;
}

/**
 * Whether `day` falls inside a client's visit: from the visit date for
 * `visitDays` days (1 when only a date is set). No visit date → never.
 */
export function isVisitOnDate(
  visitDate: string | null | undefined,
  visitDays: number | null | undefined,
  day: Date
): boolean {
  const start = parseDateOnly(visitDate);
  if (!start) return false;
  const first = startOfDay(start).getTime();
  const last = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate() + Math.max(1, visitDays ?? 1) - 1
  ).getTime();
  const t = startOfDay(day).getTime();
  return t >= first && t <= last;
}

/** Whether today falls inside a client's visit. `today` is injectable for tests. */
export function isVisitCurrentToday(
  visitDate: string | null | undefined,
  visitDays: number | null | undefined,
  today: Date = new Date()
): boolean {
  return isVisitOnDate(visitDate, visitDays, today);
}
