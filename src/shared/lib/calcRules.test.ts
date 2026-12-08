import { describe, expect, it } from "vitest";
import calcSrc from "./calc.ts?raw";
import salarySrc from "./salaryMonths.ts?raw";
import moneySrc from "./money.ts?raw";
import statusesSrc from "./statuses.ts?raw";
import datesSrc from "./dates.ts?raw";
import { computeGroupFinancials, computePeriodTotals } from "./calc";
import { buildCalcScheme, CALC_FINGERPRINT, CALC_RULES } from "./calcRules";
import { en } from "../../i18n/locales/en";
import { ka } from "../../i18n/locales/ka";
import { translate } from "../../i18n/translate";

/** Comments and whitespace do not change the maths, so they do not change the fingerprint. */
function fingerprintOf(...sources: string[]): string {
  const text = sources
    .join("\n")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "")
    .replace(/\s+/g, "");
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

describe("How it's calculated — stays in step with the formulas", () => {
  it("the scheme table shows the real per-client and total figures", () => {
    const sc = buildCalcScheme();
    expect(sc.rows[0].cells.slice(0, 3)).toEqual(["1000", "200", "800"]);
    expect(sc.rows[1].cells).toEqual(["500", "—", "500", "500"]);
    expect(sc.total.slice(0, 2)).toEqual(["1500", "200"]);
    expect(sc.total[3]).toBe("500");
  });

  it("the formulas did not change since the rules/texts were last reviewed", () => {
    const now = fingerprintOf(calcSrc, salarySrc, moneySrc, statusesSrc, datesSrc);
    expect(
      now,
      `A calculation source changed. Review src/shared/lib/calcRules.ts (rules AND the scheme: buildCalcScheme) and the calc.* + scheme.* texts in locales/en.ts and ka.ts so they still describe the maths, then set CALC_FINGERPRINT = "${now}".`
    ).toBe(CALC_FINGERPRINT);
  });

  it("the sample results shown in the window are the expected ones", () => {
    const by = Object.fromEntries(CALC_RULES.map((r) => [r.id, r.example()]));
    expect(by.amount).toMatchObject({ sum: "1500" });
    expect(by.expense).toMatchObject({ sum: "200" });
    expect(by.salary).toMatchObject({ len: 31, daily: "100", days: 2, owed: "200" });
    expect(by.myEur).toMatchObject({ amount: "1500", expense: "200", owed: "200", sum: "1100" });
    expect(by.unpaid).toMatchObject({ sum: "500" });
    expect(by.income).toMatchObject({ unpaid: "500", unpaidExpense: "0", share: "100", income: "400" });
    expect(by.month).toMatchObject({ anchor: 2, len: 31, amount: "1500" });
  });

  it("every rule has text in every language, with all its numbers filled in", () => {
    for (const [name, dict] of [["en", en], ["ka", ka]] as const) {
      for (const rule of CALC_RULES) {
        for (const key of [rule.title, rule.text]) {
          const out = translate({ en, ka } as never, "en", name, key, rule.example());
          expect(out, `${name}:${key}`).not.toMatch(/\{\w+\}/);
          expect(Object.keys(dict)).toContain(key);
        }
      }
    }
  });

  it("the 'Wrong' switch really changes the totals (foundation for future toggles)", () => {
    const rows = [
      { id: "A", periodId: "p1", customer: "A", amount: "100", expense: "", city: "", status: "wrong" as const, comment: "", visitDate: null, visitDays: null, createdAt: 0, updatedAt: 0 },
    ];
    expect(computePeriodTotals({ id: "p1" }, rows).amount).toBe(0);
    expect(computePeriodTotals({ id: "p1" }, rows, 0, { excludeWrongRows: false }).amount).toBe(100);
    const group = { id: "g1", name: "G", archived: false, defaultSalary: 0, currentCarNumber: null, createdAt: 0, updatedAt: 0 } as never;
    const period = { id: "p1", groupId: "g1", fromDate: "2026-03-02", toDate: "2026-03-03", paidWeeks: null, carNumber: null, createdAt: 0, updatedAt: 0 } as never;
    expect(computeGroupFinancials(group, [period], rows).amount).toBe(0);
    expect(computeGroupFinancials(group, [period], rows, { excludeWrongRows: false }).amount).toBe(100);
  });
});
