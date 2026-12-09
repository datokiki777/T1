import { describe, it, expect } from "vitest";
import { buildSearchIndex, searchIndex, highlightParts, datePrefixesFromQuery, visitDisplayParts } from "./search";
import type { ClientRow, Group, Period } from "../types/domain";

function makeGroup(overrides: Partial<Group> = {}): Group {
  return {
    id: "g1",
    name: "Group 1",
    archived: false,
    defaultSalary: 0,
    currentCarNumber: null,
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  };
}

function makePeriod(overrides: Partial<Period> = {}): Period {
  return {
    id: "p1",
    groupId: "g1",
    fromDate: "2026-01-01",
    toDate: "2026-01-31",
    paidWeeks: null,
    carNumber: null,
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  };
}

function makeRow(overrides: Partial<ClientRow> = {}): ClientRow {
  return {
    id: "r1",
    periodId: "p1",
    customer: "Acme Corp",
    amount: "100",
    expense: "",
    city: "Tbilisi",
    status: "none",
    comment: "",
    visitDate: null,
    visitDays: null,
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  };
}

describe("buildSearchIndex", () => {
  it("includes rows that have a customer or city", () => {
    const groups = [makeGroup()];
    const periods = [makePeriod()];
    const rows = [makeRow()];
    const index = buildSearchIndex(groups, periods, rows);
    expect(index).toHaveLength(1);
    expect(index[0].customer).toBe("Acme Corp");
    expect(index[0].city).toBe("Tbilisi");
    expect(index[0].groupName).toBe("Group 1");
  });

  it("includes a row that only has a comment (extended vs the old app)", () => {
    const groups = [makeGroup()];
    const periods = [makePeriod()];
    const rows = [makeRow({ customer: "", city: "", comment: "call back next week" })];
    const index = buildSearchIndex(groups, periods, rows);
    expect(index).toHaveLength(1);
  });

  it("excludes rows with no customer, city, or comment", () => {
    const groups = [makeGroup()];
    const periods = [makePeriod()];
    const rows = [makeRow({ customer: "", city: "", comment: "" })];
    expect(buildSearchIndex(groups, periods, rows)).toHaveLength(0);
  });

  it("skips rows whose period or group no longer exists", () => {
    const rows = [makeRow({ periodId: "missing" })];
    expect(buildSearchIndex([makeGroup()], [makePeriod()], rows)).toHaveLength(0);
  });

  it("formats amount/expense for display with no cents", () => {
    const index = buildSearchIndex([makeGroup()], [makePeriod()], [makeRow({ amount: "1500" })]);
    expect(index[0].amount).toBe("1500");
    expect(index[0].expense).toBe("0");
  });
});

describe("searchIndex", () => {
  const index = buildSearchIndex(
    [makeGroup()],
    [makePeriod()],
    [
      makeRow({ id: "r1", customer: "Acme Corp", city: "Tbilisi", comment: "" }),
      makeRow({ id: "r2", customer: "Beta LLC", city: "Batumi", comment: "wants a discount" }),
      makeRow({ id: "r3", customer: "Gamma Inc", city: "Kutaisi", comment: "" }),
    ]
  );

  it("matches by client name (partial, case-insensitive)", () => {
    const results = searchIndex(index, "acme");
    expect(results.map((r) => r.rowId)).toEqual(["r1"]);
  });

  it("matches by city/address", () => {
    const results = searchIndex(index, "batu");
    expect(results.map((r) => r.rowId)).toEqual(["r2"]);
  });

  it("matches by comment/notes", () => {
    const results = searchIndex(index, "discount");
    expect(results.map((r) => r.rowId)).toEqual(["r2"]);
  });

  it("returns an empty array for a blank query", () => {
    expect(searchIndex(index, "   ")).toEqual([]);
  });

  it("returns no more than 40 results", () => {
    const bigIndex = Array.from({ length: 100 }, (_, i) => ({
      ...index[0],
      rowId: `r${i}`,
      customer: "Acme " + i,
    }));
    expect(searchIndex(bigIndex, "acme")).toHaveLength(40);
  });
});

describe("highlightParts", () => {
  it("splits the matched substring out for highlighting", () => {
    const parts = highlightParts("Acme Corp", "cme");
    expect(parts).toEqual([
      { text: "A", match: false },
      { text: "cme", match: true },
      { text: " Corp", match: false },
    ]);
  });

  it("is case-insensitive", () => {
    const parts = highlightParts("Acme Corp", "ACME");
    expect(parts.some((p) => p.match && p.text === "Acme")).toBe(true);
  });

  it("returns the whole text unmatched when the query is empty", () => {
    expect(highlightParts("Acme Corp", "")).toEqual([{ text: "Acme Corp", match: false }]);
  });

  it("escapes regex special characters in the query", () => {
    expect(() => highlightParts("a.b (c)", "(c)")).not.toThrow();
    const parts = highlightParts("a.b (c)", "(c)");
    expect(parts.some((p) => p.match && p.text === "(c)")).toBe(true);
  });
});

describe("searching by visit date", () => {
  const index = buildSearchIndex(
    [makeGroup()],
    [makePeriod()],
    [
      makeRow({ id: "r1", customer: "Alpha", visitDate: "2026-01-05", visitDays: 3 }), // 05,06,07/01
      makeRow({ id: "r2", customer: "Beta", visitDate: "2026-01-15", visitDays: null }), // 15/01 only
      makeRow({ id: "r3", customer: "Gamma", visitDate: null, visitDays: null }),
    ]
  );

  it("builds the visit text and every covered day", () => {
    expect(index[0].visit).toBe("05/01/2026 · 3 days");
    expect(index[0].visitDates).toEqual(["05/01/2026", "06/01/2026", "07/01/2026"]);
    expect(index[1].visit).toBe("15/01/2026");
    expect(index[2].visit).toBe("");
  });

  it("finds a client on any day of a multi-day visit, not just the first", () => {
    expect(searchIndex(index, "05/01").map((r) => r.rowId)).toEqual(["r1"]);
    expect(searchIndex(index, "07/01/2026").map((r) => r.rowId)).toEqual(["r1"]);
    expect(searchIndex(index, "08/01")).toEqual([]);
  });

  it("accepts European shorthand: 5.1, 5-1-2026, and a partial month while typing", () => {
    expect(searchIndex(index, "5.1").map((r) => r.rowId)).toEqual(["r1"]);
    expect(searchIndex(index, "6-1-2026").map((r) => r.rowId)).toEqual(["r1"]);
    expect(searchIndex(index, "15/0").map((r) => r.rowId)).toEqual(["r2"]);
  });

  it("does not mistake 5/1 for 15/01 (day is padded), and 5/1 also finds January", () => {
    expect(searchIndex(index, "5/1").map((r) => r.rowId)).toEqual(["r1"]);
  });

  it("plain numbers never match dates", () => {
    expect(searchIndex(index, "01")).toEqual([]);
    expect(searchIndex(index, "2026")).toEqual([]);
  });

  it("datePrefixesFromQuery only accepts date-shaped text", () => {
    expect(datePrefixesFromQuery("5.12")).toEqual(["05/12"]);
    expect(datePrefixesFromQuery("5.1")).toEqual(["05/1", "05/01"]);
    expect(datePrefixesFromQuery("5.1.2026")).toEqual(["05/01/2026"]);
    expect(datePrefixesFromQuery("05/")).toEqual(["05/"]);
    expect(datePrefixesFromQuery("12")).toBeNull();
    expect(datePrefixesFromQuery("acme")).toBeNull();
    expect(datePrefixesFromQuery("1/2/3/4")).toBeNull();
  });
});

describe("visitDisplayParts", () => {
  const item = {
    visit: "10/03/2026 · 3 days",
    visitDates: ["10/03/2026", "11/03/2026", "12/03/2026"],
  };

  it("marks the matched part of the first day and keeps the day count", () => {
    expect(visitDisplayParts(item, "10/03")).toEqual([
      { text: "10/03", match: true },
      { text: "/2026 · 3 days", match: false },
    ]);
  });

  it("on a later day shows that day, marked, and where the visit starts", () => {
    expect(visitDisplayParts(item, "11.3.2026")).toEqual([
      { text: "11/03/2026", match: true },
      { text: " · 3 days from 10/03/2026", match: false },
    ]);
  });

  it("is unmarked for non-date queries and empty without a visit", () => {
    expect(visitDisplayParts(item, "acme")).toEqual([{ text: "10/03/2026 · 3 days", match: false }]);
    expect(visitDisplayParts({ visit: "", visitDates: [] }, "10/03")).toEqual([]);
  });
});

describe("searchIndex — grouped by year", () => {
  const now = new Date(2026, 11, 9);
  const groups = [makeGroup()];
  const periods = [
    makePeriod({ id: "p24", fromDate: "2024-03-04", toDate: "2024-03-31" }),
    makePeriod({ id: "p25", fromDate: "2025-12-09", toDate: "2025-12-16" }),
    makePeriod({ id: "p26", fromDate: "2026-11-11", toDate: "2026-11-25" }),
    makePeriod({ id: "pnone", fromDate: null, toDate: null }),
  ];
  const rows = [
    makeRow({ id: "old", periodId: "p24", customer: "Kakala 2024" }),
    makeRow({ id: "mid", periodId: "p25", customer: "Kakala 2025" }),
    makeRow({ id: "cur", periodId: "p26", customer: "Karin" }),
    makeRow({ id: "und", periodId: "pnone", customer: "Kay undated" }),
  ];

  it("lists this year first, then older years newest-first, undated last", () => {
    const index = buildSearchIndex(groups, periods, rows);
    const ids = searchIndex(index, "ka", now).map((r) => r.rowId);
    expect(ids).toEqual(["cur", "mid", "old", "und"]);
  });

  it("carries the year of each result", () => {
    const index = buildSearchIndex(groups, periods, rows);
    const years = searchIndex(index, "ka", now).map((r) => r.year);
    expect(years).toEqual([2026, 2025, 2024, null]);
  });

  it("older years can never push this year out of the 40 shown", () => {
    const many = Array.from({ length: 60 }, (_, i) => makeRow({ id: `o${i}`, periodId: "p25", customer: `Kay ${i}` }));
    const index = buildSearchIndex(groups, periods, [...many, makeRow({ id: "cur", periodId: "p26", customer: "Kay now" })]);
    const results = searchIndex(index, "kay", now);
    expect(results).toHaveLength(40);
    expect(results[0].rowId).toBe("cur");
  });
});
