import { describe, expect, it } from "vitest";
import { carKey, computeCarStats, listCars, periodsForCar } from "./carStats";
import type { ClientRow, Group, Period } from "../types/domain";

const groups = [
  { id: "g1", name: "A", archived: false, defaultRate: 10, defaultSalary: 0 },
  { id: "g2", name: "B", archived: true, defaultRate: 20, defaultSalary: 0 },
] as unknown as Group[];
function period(id: string, groupId: string, from: string, to: string, car: string | null): Period {
  return { id, groupId, fromDate: from, toDate: to, paidWeeks: 0, carNumber: car, createdAt: 1, updatedAt: 1 } as Period;
}
function row(id: string, periodId: string, a: string, b: string, status = "none"): ClientRow {
  return { id, periodId, customer: "C", amount: a, expense: b, city: "", comment: "", status, visitDate: null, visitDays: null, createdAt: 1, updatedAt: 1 } as unknown as ClientRow;
}
const periods = [
  period("p1", "g1", "2026-01-01", "2026-01-10", "108"),
  period("p2", "g2", "2025-05-01", "2025-05-10", " 108 "),
  period("p3", "g1", "2026-03-01", "2026-03-10", "205"),
  period("p4", "g1", "2026-04-01", "2026-04-10", null),
];

describe("carStats", () => {
  it("normalises the car number", () => {
    expect(carKey(" bw  108 ")).toBe("BW 108");
    expect(carKey(null)).toBe("");
  });
  it("lists distinct cars across all groups, newest first, skipping periods without a car", () => {
    const cars = listCars(periods);
    expect(cars.map((c) => c.key)).toEqual(["205", "108"]);
    expect(cars.find((c) => c.key === "108")?.periodCount).toBe(2);
  });
  it("selects a car's periods across active and archived groups", () => {
    expect(periodsForCar(periods, "108").map((p) => p.id).sort()).toEqual(["p1", "p2"]);
  });
  it("sums a car's totals over every group it ran in and reports its date span", () => {
    const rows = [row("r1", "p1", "1000", "400"), row("r2", "p2", "500", "300"), row("r3", "p3", "9999", "1")];
    const s = computeCarStats(groups, periods, rows, "108");
    expect(s.periodCount).toBe(2);
    expect(s.totals.amount).toBe(1500);
    expect(s.totals.expense).toBe(700);
    expect(s.totals.myEur).toBe(800);
    
    expect(s.min?.getFullYear()).toBe(2025);
    expect(s.max?.getFullYear()).toBe(2026);
  });
});
