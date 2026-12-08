import type { ClientRow, Group, Period } from "../types/domain";
import type { TranslationKey } from "../../i18n";
import { computeGroupFinancials, computeMonthlyTotals, computePeriodTotals, formatMoney } from "./calc";
import { computeGroupSalaryMonths, salaryMonthLength, salaryMonthIndex } from "./salaryMonths";
import { parseDateOnly } from "./dates";
import type { CalcOptions } from "./calcOptions";

/**
 * The "How it's calculated" window: one entry per rule, in reading order.
 *
 * Staying in step with the maths (three layers):
 *  1. The numbers in every example are COMPUTED here by the real functions in
 *     calc.ts / salaryMonths.ts from fixed sample data — they cannot drift.
 *  2. calcRules.test.ts pins those example results, so a formula change that
 *     alters them fails the build.
 *  3. calcRules.test.ts fingerprints the source of calc.ts/salaryMonths.ts/
 *     money.ts/statuses.ts/dates.ts; any change there fails until someone
 *     reviews these rules and the calc.* texts (en + ka) and then updates
 *     CALC_FINGERPRINT below.
 *
 * `option`: the CalcOptions switch that changes this rule. The window can show
 * a small on/off switch for it once CALC_RULE_TOGGLES_ENABLED is turned on and
 * the options are stored (see calcOptions.ts) — the maths already honours them.
 */
export const CALC_FINGERPRINT = "f461d261";

export const CALC_RULE_TOGGLES_ENABLED = false;

/** Values for {placeholders} in the window's intro line. */
export const CALC_INTRO_PARAMS = {};

export interface CalcRule {
  id: string;
  title: TranslationKey;
  text: TranslationKey;
  option?: keyof CalcOptions;
  example: () => Record<string, string | number>;
}

const NOW = 0;
const SALARY = 3100; // per salary month; the sample month is 31 days -> 100 a day

function row(id: string, amount: string, expense: string, status: ClientRow["status"], visitDate: string | null): ClientRow {
  return { id, periodId: "p1", customer: id, amount, expense, city: "", status, comment: "", visitDate, visitDays: 1, createdAt: NOW, updatedAt: NOW } as ClientRow;
}

/** Fixed sample: A done, B unpaid (no Expense), C is "Wrong". Visits on 2 and 3 March. */
const SAMPLE_ROWS = [
  row("A", "1000", "200", "done", "2026-03-02"),
  row("B", "500", "", "unpaid", "2026-03-03"),
  row("C", "300", "", "wrong", "2026-03-04"),
];

const SAMPLE_PERIOD = { id: "p1", groupId: "g1", fromDate: "2026-03-02", toDate: "2026-03-15", paidWeeks: null, carNumber: null, createdAt: NOW, updatedAt: NOW } as Period;
const SAMPLE_GROUP = { id: "g1", name: "Sample", archived: false, defaultSalary: SALARY, currentCarNumber: null, createdAt: NOW, updatedAt: NOW } as unknown as Group;

const m = (n: number) => formatMoney(n);

function sample() {
  const f = computeGroupFinancials(SAMPLE_GROUP, [SAMPLE_PERIOD], SAMPLE_ROWS);
  const sm = computeGroupSalaryMonths(SAMPLE_GROUP, [SAMPLE_PERIOD], SAMPLE_ROWS);
  const month = sm.months[0];
  const idx = salaryMonthIndex(parseDateOnly("2026-03-02")!, sm.anchorDay ?? 1);
  const len = salaryMonthLength(idx, sm.anchorDay ?? 1);
  return { f, sm, month, len };
}

export const CALC_RULES: CalcRule[] = [
  {
    id: "amount",
    title: "calc.amount.title",
    text: "calc.amount.text",
    example: () => ({ a: 1000, b: 500, sum: m(sample().f.amount) }),
  },
  {
    id: "expense",
    title: "calc.expense.title",
    text: "calc.expense.text",
    example: () => ({ sum: m(sample().f.expense) }),
  },
  {
    id: "salary",
    title: "calc.salary.title",
    text: "calc.salary.text",
    example: () => {
      const { f, month, len } = sample();
      return { salary: SALARY, len, daily: m(SALARY / len), days: month.days, owed: m(f.salary) };
    },
  },
  {
    id: "myEur",
    title: "calc.myEur.title",
    text: "calc.myEur.text",
    example: () => {
      const { f } = sample();
      return { amount: m(f.amount), expense: m(f.expense), owed: m(f.salary), sum: m(f.myEur) };
    },
  },
  {
    id: "unpaid",
    title: "calc.unpaid.title",
    text: "calc.unpaid.text",
    example: () => ({ sum: m(sample().f.unpaid) }),
  },
  {
    id: "income",
    title: "calc.income.title",
    text: "calc.income.text",
    example: () => {
      const { f, month } = sample();
      return {
        unpaid: m(f.unpaid),
        unpaidExpense: m(month.unpaidExpense),
        share: m(month.unpaidSalary),
        income: m(f.income),
      };
    },
  },
  {
    id: "wrong",
    title: "calc.wrong.title",
    text: "calc.wrong.text",
    option: "excludeWrongRows",
    example: () => ({ c: 300 }),
  },
  {
    id: "month",
    title: "calc.month.title",
    text: "calc.month.text",
    example: () => {
      const { sm, len } = sample();
      const monthly = computeMonthlyTotals("2026-03", [SAMPLE_GROUP], [SAMPLE_PERIOD], SAMPLE_ROWS);
      return { anchor: sm.anchorDay ?? 0, len, amount: m(monthly.amount) };
    },
  },
];

/* ---------- Scheme window: flow diagram + worked table ---------- */

export type SchemeTone = "info" | "success" | "accent" | "neutral";

export interface SchemeNode {
  id: string;
  title: TranslationKey;
  sub: TranslationKey;
  tone: SchemeTone;
  skipped?: boolean;
}

export interface SchemeRow {
  title: TranslationKey;
  sub: TranslationKey;
  cells: string[];
  skipped?: boolean;
}

export interface CalcScheme {
  flow: SchemeNode[][];
  columns: TranslationKey[];
  rows: SchemeRow[];
  total: string[];
}

const dash = (n: number) => (n === 0 ? "—" : m(n));

/** Numbers come from the real calc functions, like the rule examples. */
export function buildCalcScheme(): CalcScheme {
  const { f } = sample();
  const cellsOf = (r: ClientRow, skipped: boolean): string[] => {
    if (skipped) return [r.amount, r.expense || "—", "—", "—"];
    const t = computePeriodTotals({ id: "p1" }, [r], 0);
    return [r.amount, r.expense || "—", m(t.myEur), dash(t.unpaid)];
  };
  return {
    flow: [
      [
        { id: "rows", title: "scheme.rows.title", sub: "scheme.rows.sub", tone: "info" },
        { id: "wrong", title: "scheme.wrong.title", sub: "scheme.wrong.sub", tone: "neutral", skipped: true },
      ],
      [{ id: "period", title: "scheme.period.title", sub: "scheme.period.sub", tone: "success" }],
      [{ id: "salary", title: "scheme.salary.title", sub: "scheme.salary.sub", tone: "accent" }],
      [{ id: "group", title: "scheme.group.title", sub: "scheme.group.sub", tone: "success" }],
      [
        { id: "unpaid", title: "scheme.unpaid.title", sub: "scheme.unpaid.sub", tone: "accent" },
        { id: "income", title: "scheme.income.title", sub: "scheme.income.sub", tone: "success" },
      ],
    ],
    columns: ["calc.amount.title", "calc.expense.title", "calc.myEur.title", "calc.unpaid.title"],
    rows: [
      { title: "scheme.clientA", sub: "scheme.note.done", cells: cellsOf(SAMPLE_ROWS[0], false) },
      { title: "scheme.clientB", sub: "scheme.note.unpaid", cells: cellsOf(SAMPLE_ROWS[1], false) },
      { title: "scheme.clientC", sub: "scheme.note.wrong", cells: cellsOf(SAMPLE_ROWS[2], true), skipped: true },
      { title: "scheme.salaryRow", sub: "scheme.note.salary", cells: ["—", "—", `−${m(f.salary)}`, "—"] },
    ],
    total: [m(f.amount), m(f.expense), m(f.myEur), m(f.unpaid)],
  };
}
