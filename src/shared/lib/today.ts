import { sortGroupsByLatestPeriod } from "./dates";
import { isVisitOnDate } from "./visit";
import type { ClientRow, Group, Period } from "../types/domain";

export interface TodayItem {
  row: ClientRow;
  period: Period;
}

export interface TodayGroupEntry {
  group: Group;
  items: TodayItem[];
}

/**
 * Every client whose visit covers `day`, across all ACTIVE (non-archived)
 * groups, bucketed per group. Groups with nothing that day are left out.
 * Groups keep the app's usual order (newest-working first); clients inside
 * a group are alphabetical.
 */
export function getTodayEntries(
  groups: Group[],
  periods: Period[],
  rows: ClientRow[],
  day: Date
): TodayGroupEntry[] {
  const periodById = new Map(periods.map((p) => [p.id, p]));
  const byGroup = new Map<string, TodayItem[]>();
  for (const row of rows) {
    if (!isVisitOnDate(row.visitDate, row.visitDays, day)) continue;
    const period = periodById.get(row.periodId);
    if (!period) continue;
    const list = byGroup.get(period.groupId) ?? [];
    list.push({ row, period });
    byGroup.set(period.groupId, list);
  }
  const active = groups.filter((g) => !g.archived && byGroup.has(g.id));
  return sortGroupsByLatestPeriod(active, periods).map((group) => ({
    group,
    items: [...(byGroup.get(group.id) ?? [])].sort((a, b) =>
      (a.row.customer.trim() || "~").localeCompare(b.row.customer.trim() || "~")
    ),
  }));
}
