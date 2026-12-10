import { describe, expect, it } from "vitest";
import { buildSearchIndex } from "./search";
import { formatChangedAt, recentlyChanged, RECENT_LIMIT } from "./recentChanges";
import type { ClientRow, Group, Period } from "../types/domain";

const groups = [
  { id: "g1", name: "A", archived: false },
  { id: "g2", name: "B", archived: true },
] as unknown as Group[];
const periods = [
  { id: "p1", groupId: "g1", fromDate: "2026-11-01", toDate: "2026-11-08" },
  { id: "p2", groupId: "g2", fromDate: "2025-01-01", toDate: "2025-01-08" },
] as unknown as Period[];
function row(id: string, periodId: string, updatedAt: number): ClientRow {
  return { id, periodId, customer: "C" + id, city: "", comment: "", status: "none", visitDate: null, visitDays: null, amount: "1", expense: "1", createdAt: 1, updatedAt } as unknown as ClientRow;
}

describe("recentlyChanged", () => {
  it("lists the newest edits first, across active and archived groups", () => {
    const rows = [row("a", "p1", 10), row("b", "p2", 30), row("c", "p1", 20)];
    const out = recentlyChanged(buildSearchIndex(groups, periods, rows));
    expect(out.map((i) => i.rowId)).toEqual(["b", "c", "a"]);
  });
  it("caps at RECENT_LIMIT and skips clients with no edit time", () => {
    const rows = Array.from({ length: 8 }, (_, i) => row("r" + i, "p1", i + 1));
    rows.push(row("none", "p1", 0));
    const out = recentlyChanged(buildSearchIndex(groups, periods, rows));
    expect(out).toHaveLength(RECENT_LIMIT);
    expect(out[0].rowId).toBe("r7");
    expect(out.some((i) => i.rowId === "none")).toBe(false);
  });
  it("formats the edit time dd/mm/yyyy hh:mm", () => {
    expect(formatChangedAt(new Date(2026, 11, 10, 22, 5).getTime())).toBe("10/12/2026 22:05");
  });
});
