import { describe, expect, it } from "vitest";
import { getOldYearLabel, getPeriodYear, getYearBreaks } from "./yearMarks";

const p = (id: string, fromDate: string | null) => ({ id, fromDate });

describe("year markers", () => {
  it("a period belongs to the year it starts in, even across New Year", () => {
    expect(getPeriodYear({ fromDate: "2025-12-15" })).toBe(2025);
    expect(getPeriodYear({ fromDate: null })).toBeNull();
  });

  it("marks the first period of each later year, and nothing inside a single year", () => {
    const sorted = [p("a", "2025-11-03"), p("b", "2025-12-15"), p("c", "2026-01-12"), p("d", "2026-02-09")];
    expect([...getYearBreaks(sorted)]).toEqual([["c", 2026]]);
    expect(getYearBreaks([p("a", "2026-01-05"), p("b", "2026-03-02")]).size).toBe(0);
  });

  it("ignores undated periods when looking for breaks", () => {
    const sorted = [p("a", "2025-12-01"), p("b", "2026-01-05"), p("c", null)];
    expect([...getYearBreaks(sorted)]).toEqual([["b", 2026]]);
  });

  it("only years other than the current one get a chip", () => {
    const now = new Date(2026, 5, 1);
    expect(getOldYearLabel({ fromDate: "2025-12-15" }, now)).toBe(2025);
    expect(getOldYearLabel({ fromDate: "2026-01-12" }, now)).toBeNull();
    expect(getOldYearLabel({ fromDate: null }, now)).toBeNull();
  });
});
