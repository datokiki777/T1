import { describe, expect, it } from "vitest";
import type { ClientRow } from "../types/domain";
import { addEntryPatch, removeEntryPatch, sanitizeEntries, todayIso } from "./moneyEntries";
import { computePeriodTotals } from "./calc";

const base: ClientRow = {
  id: "r", periodId: "p", customer: "", amount: "500", expense: "100", city: "", status: "none",
  comment: "", visitDate: null, visitDays: null, createdAt: 0, updatedAt: 0,
};

describe("money entries", () => {
  it("add raises the total and logs the entry; remove reverses it", () => {
    const add = addEntryPatch(base, "expense", 36, "2020-01-01", " taxi ")!;
    expect(add.expense).toBe("136");
    const row = { ...base, ...add };
    expect(row.expenseEntries).toHaveLength(1);
    expect(row.expenseEntries![0]).toMatchObject({ value: 36, date: "2020-01-01", comment: "taxi" });
    const rm = removeEntryPatch(row, "expense", row.expenseEntries![0].id)!;
    expect(rm.expense).toBe("100");
    expect(rm.expenseEntries).toEqual([]);
  });

  it("rejects zero / negative / NaN", () => {
    for (const v of [0, -3, NaN]) expect(addEntryPatch(base, "amount", v, null, "")).toBeNull();
  });

  it("entry dates never change any calculation (only the total string counts)", () => {
    const period = { id: "p", groupId: "g", fromDate: "2025-01-01", toDate: "2025-01-07", paidWeeks: null, carNumber: null, createdAt: 0, updatedAt: 0 };
    const inside = { ...base, ...addEntryPatch(base, "expense", 40, "2025-01-03", "")! };
    const outside = { ...base, ...addEntryPatch(base, "expense", 40, "1999-12-31", "")! };
    expect(computePeriodTotals(period, [inside])).toEqual(computePeriodTotals(period, [outside]));
  });

  it("sanitizes junk but keeps good entries; old rows without entries stay undefined", () => {
    expect(sanitizeEntries(undefined)).toBeUndefined();
    const out = sanitizeEntries([{ id: "a", value: 5.4, date: "2025-02-03", comment: "x" }, { value: -1 }, null, { value: 7, date: "bad" }])!;
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual({ id: "a", value: 5, date: "2025-02-03", comment: "x" });
    expect(out[1].date).toBeNull();
  });

  it("todayIso uses local YYYY-MM-DD", () => {
    expect(todayIso(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});
