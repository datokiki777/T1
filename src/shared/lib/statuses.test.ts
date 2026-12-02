import { describe, expect, it } from "vitest";
import {
  ALL_STATUSES,
  COUNTED_STATUSES,
  STATUS_LABEL,
  STATUS_LABEL_ICON,
  emptyStatusCounts,
  isExcludedFromTotals,
} from "./statuses";

describe("status registry", () => {
  it("lists none first, then the counted statuses, in cycle order", () => {
    expect(ALL_STATUSES).toEqual(["none", "unpaid", "done", "fail", "fixed", "wrong"]);
    expect(COUNTED_STATUSES).toEqual(["unpaid", "done", "fail", "fixed", "wrong"]);
  });

  it("has a label for every status", () => {
    for (const s of ALL_STATUSES) {
      expect(STATUS_LABEL).toHaveProperty(s);
      expect(STATUS_LABEL_ICON[s]).toBeTruthy();
    }
    expect(STATUS_LABEL.done).toBe("Done");
  });

  it("only 'wrong' is excluded from totals", () => {
    expect(ALL_STATUSES.filter(isExcludedFromTotals)).toEqual(["wrong"]);
  });

  it("emptyStatusCounts has a zero for every counted status", () => {
    expect(Object.keys(emptyStatusCounts()).sort()).toEqual([...COUNTED_STATUSES].sort());
    expect(Object.values(emptyStatusCounts()).every((n) => n === 0)).toBe(true);
  });
});
