import { describe, expect, it } from "vitest";
import { getTodayEntries } from "./today";
import { isVisitOnDate } from "./visit";
import type { ClientRow, Group, Period } from "../types/domain";

const g = (id: string, name: string, archived = false): Group => ({
  id, name, archived, defaultSalary: 0, currentCarNumber: null, createdAt: 0, updatedAt: 0,
});
const p = (id: string, groupId: string, from: string, to: string): Period => ({
  id, groupId, fromDate: from, toDate: to, paidWeeks: null, carNumber: null, createdAt: 0, updatedAt: 0,
});
const r = (id: string, periodId: string, customer: string, visitDate: string | null, visitDays: number | null): ClientRow => ({
  id, periodId, customer, amount: "", expense: "", city: "", status: "none", comment: "", visitDate, visitDays, createdAt: 0, updatedAt: 0,
});

describe("isVisitOnDate", () => {
  it("covers the visit date for visitDays days (1 when only a date)", () => {
    const d = (s: string) => new Date(`${s}T12:00:00`);
    expect(isVisitOnDate("2026-12-07", 3, d("2026-12-07"))).toBe(true);
    expect(isVisitOnDate("2026-12-07", 3, d("2026-12-09"))).toBe(true);
    expect(isVisitOnDate("2026-12-07", 3, d("2026-12-10"))).toBe(false);
    expect(isVisitOnDate("2026-12-07", 3, d("2026-12-06"))).toBe(false);
    expect(isVisitOnDate("2026-12-07", null, d("2026-12-08"))).toBe(false);
    expect(isVisitOnDate(null, 3, d("2026-12-07"))).toBe(false);
  });
});

describe("getTodayEntries", () => {
  const groups = [g("g1", "Alpha"), g("g2", "Beta"), g("g3", "Gamma"), g("ga", "Old", true)];
  const periods = [
    p("p1", "g1", "2026-12-01", "2026-12-14"),
    p("p2", "g2", "2026-11-01", "2026-11-14"),
    p("p3", "g3", "2026-12-01", "2026-12-14"),
    p("pa", "ga", "2026-12-01", "2026-12-14"),
  ];
  const rows = [
    r("r1", "p1", "Zed", "2026-12-07", 1),
    r("r2", "p1", "Acme", "2026-12-06", 3),
    r("r3", "p2", "Beta Client", "2026-12-07", 1),
    r("r4", "p3", "Not today", "2026-12-10", 1),
    r("r5", "pa", "Archived", "2026-12-07", 1),
    r("r6", "p1", "No date", null, 2),
    r("r7", "missing", "Orphan", "2026-12-07", 1),
  ];

  it("groups clients that day per active group, skipping empty/archived groups", () => {
    const out = getTodayEntries(groups, periods, rows, new Date("2026-12-07T10:00:00"));
    expect(out.map((e) => e.group.name)).toEqual(["Alpha", "Beta"]);
    expect(out[0].items.map((i) => i.row.customer)).toEqual(["Acme", "Zed"]);
    expect(out[1].items.map((i) => i.row.customer)).toEqual(["Beta Client"]);
  });

  it("works for other days and returns [] when nobody works", () => {
    expect(getTodayEntries(groups, periods, rows, new Date("2026-12-10T10:00:00")).map((e) => e.group.name)).toEqual(["Gamma"]);
    expect(getTodayEntries(groups, periods, rows, new Date("2026-12-20T10:00:00"))).toEqual([]);
  });
});
