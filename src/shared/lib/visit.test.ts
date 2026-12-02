import { describe, expect, it } from "vitest";
import { getVisitProblem } from "./visit";

const from = new Date(2026, 9, 14); // 14/10/2026
const to = new Date(2026, 9, 28); // 28/10/2026

describe("getVisitProblem", () => {
  it("is null when a date + days fit inside the period", () => {
    expect(
      getVisitProblem({ periodFrom: from, periodTo: to, visitDate: new Date(2026, 9, 20), visitDays: 3 })
    ).toBeNull();
  });

  it("flags a date before the period start or days running past the end", () => {
    expect(
      getVisitProblem({ periodFrom: from, periodTo: to, visitDate: new Date(2026, 9, 10), visitDays: 1 })
    ).toMatch(/go outside the period/);
    expect(
      getVisitProblem({ periodFrom: from, periodTo: to, visitDate: new Date(2026, 9, 27), visitDays: 5 })
    ).toMatch(/go outside the period/);
  });

  it("flags days alone when longer than the period", () => {
    expect(getVisitProblem({ periodFrom: from, periodTo: to, visitDate: null, visitDays: 20 })).toMatch(
      /only 15 days long/
    );
    expect(getVisitProblem({ periodFrom: from, periodTo: to, visitDate: null, visitDays: 5 })).toBeNull();
  });

  it("has nothing to compare without a valid period range or without visit data", () => {
    expect(getVisitProblem({ periodFrom: null, periodTo: to, visitDate: new Date(2026, 0, 1), visitDays: 1 })).toBeNull();
    expect(getVisitProblem({ periodFrom: to, periodTo: from, visitDate: new Date(2026, 0, 1), visitDays: 1 })).toBeNull();
    expect(getVisitProblem({ periodFrom: from, periodTo: to, visitDate: null, visitDays: null })).toBeNull();
  });
});
