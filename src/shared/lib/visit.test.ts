import { describe, expect, it } from "vitest";
import { getVisitProblem, isVisitCurrentToday } from "./visit";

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

describe("isVisitCurrentToday", () => {
  const today = new Date(2026, 11, 4); // 04/12/2026

  it("is true on the visit date itself (days default to 1)", () => {
    expect(isVisitCurrentToday("2026-12-04", null, today)).toBe(true);
  });

  it("covers every day of a multi-day visit, inclusive", () => {
    expect(isVisitCurrentToday("2026-12-02", 3, today)).toBe(true); // 2,3,4
    expect(isVisitCurrentToday("2026-12-04", 3, today)).toBe(true);
    expect(isVisitCurrentToday("2026-12-01", 3, today)).toBe(false); // 1,2,3
  });

  it("is false before the visit, after it, or with no visit date", () => {
    expect(isVisitCurrentToday("2026-12-05", 2, today)).toBe(false);
    expect(isVisitCurrentToday("2026-12-03", 1, today)).toBe(false);
    expect(isVisitCurrentToday(null, 5, today)).toBe(false);
    expect(isVisitCurrentToday("", 1, today)).toBe(false);
  });
});
