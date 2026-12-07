import type { ClientRow, MoneyEntry } from "../types/domain";
import { generateId } from "./id";
import { parseMoney } from "./money";

export type MoneyField = "amount" | "expense";

export function entriesKey(field: MoneyField): "amountEntries" | "expenseEntries" {
  return field === "amount" ? "amountEntries" : "expenseEntries";
}

export function entriesOf(row: ClientRow, field: MoneyField): MoneyEntry[] {
  return row[entriesKey(field)] ?? [];
}

/** Local-time YYYY-MM-DD (not UTC, so "today" is the person's today). */
export function todayIso(d: Date = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Cleans an untrusted entries value (backup / cloud / old data). Never throws. */
export function sanitizeEntries(raw: unknown): MoneyEntry[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: MoneyEntry[] = [];
  for (const e of raw) {
    if (typeof e !== "object" || e === null) continue;
    const r = e as Record<string, unknown>;
    const value = typeof r.value === "number" ? Math.round(r.value) : NaN;
    if (!Number.isFinite(value) || value <= 0) continue;
    out.push({
      id: typeof r.id === "string" && r.id ? r.id : generateId(),
      value,
      date: typeof r.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : null,
      comment: typeof r.comment === "string" ? r.comment.slice(0, 300) : "",
    });
  }
  return out;
}

/** Keeps a row's entries well-formed; leaves rows without entries untouched. */
export function sanitizeRowEntries<T extends ClientRow>(row: T): T {
  const next: T = { ...row };
  for (const key of ["amountEntries", "expenseEntries"] as const) {
    if (row[key] === undefined) continue;
    const clean = sanitizeEntries(row[key]);
    if (clean === undefined) delete next[key];
    else next[key] = clean;
  }
  return next;
}

export function entriesSum(entries: MoneyEntry[]): number {
  return entries.reduce((n, e) => n + e.value, 0);
}

function currentTotal(row: ClientRow, field: MoneyField): number {
  const n = Math.round(parseMoney(row[field]));
  return Number.isFinite(n) ? n : 0;
}

/** Patch that adds an entry AND raises the row's total by its value. */
export function addEntryPatch(
  row: ClientRow,
  field: MoneyField,
  value: number,
  date: string | null,
  comment: string
): Partial<ClientRow> | null {
  const v = Math.round(value);
  if (!Number.isFinite(v) || v <= 0) return null;
  const entry: MoneyEntry = { id: generateId(), value: v, date: date || null, comment: comment.trim() };
  return {
    [field]: String(currentTotal(row, field) + v),
    [entriesKey(field)]: [...entriesOf(row, field), entry],
  };
}

/** Patch that removes an entry AND lowers the row's total by its value (never below 0). */
export function removeEntryPatch(row: ClientRow, field: MoneyField, entryId: string): Partial<ClientRow> | null {
  const entry = entriesOf(row, field).find((e) => e.id === entryId);
  if (!entry) return null;
  return {
    [field]: String(Math.max(0, currentTotal(row, field) - entry.value)),
    [entriesKey(field)]: entriesOf(row, field).filter((e) => e.id !== entryId),
  };
}
