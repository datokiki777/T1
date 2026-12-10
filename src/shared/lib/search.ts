import type { ClientRow, DoneStatus, Group, Period } from "../types/domain";
import { parseMoney } from "./money";
import { formatMoney } from "./calc";
import { formatPeriodDate, parseDateOnly } from "./dates";
import { getPeriodById } from "./entityLookup";
import { getPeriodYear } from "./yearMarks";
import { t } from "../../i18n";

export interface SearchIndexItem {
  groupId: string;
  periodId: string;
  rowId: string;
  groupName: string;
  groupArchived: boolean;
  from: string; // formatted for display, "—" if unset
  to: string;
  /** The year the period starts in (null when undated) — results are grouped by it. */
  year: number | null;
  customer: string;
  city: string;
  comment: string;
  /** Visit as shown on the card ("05/12/2026 · 3 days"), "" when unset. */
  visit: string;
  /** Every day of the visit window as dd/mm/yyyy — what a typed date is matched against. */
  visitDates: string[];
  amount: string; // formatted for display
  expense: string;
  status: DoneStatus;
  /** Last edit time (ms) — what the "Last 5" list is sorted by. 0 when unknown. */
  updatedAt: number;
}

/** Longest visit window we expand into individual days (sanity cap). */
const MAX_VISIT_DAYS = 60;

function describeVisit(
  visitDate: string | null | undefined,
  visitDays: number | null | undefined
): { visit: string; visitDates: string[] } {
  const start = parseDateOnly(visitDate);
  if (!start) return { visit: "", visitDates: [] };
  const days = Math.min(MAX_VISIT_DAYS, Math.max(1, visitDays ?? 1));
  const visitDates: string[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    visitDates.push(formatPeriodDate(iso));
  }
  const first = visitDates[0];
  return { visit: days > 1 ? `${first} · ${t("common.days", { count: days })}` : first, visitDates };
}

// "5.12", "05/12", "5-1-2026", "05/1" — digits with a . / - separator.
const DATE_LIKE = /^\d{1,2}[./-]\d{0,2}([./-]\d{0,4})?$/;

/**
 * Turns a typed date (European order: day, month, year) into the prefixes
 * the stored dd/mm/yyyy strings may start with, or null when the text does
 * not look like a date (so plain numbers like "12" or "2026" never match).
 *
 * A one-digit month with no year yet is ambiguous — "5/1" is January *or*
 * the start of 10/11/12 typed so far — so both prefixes are returned:
 * "5.1" → ["05/1", "05/01"]. With a year it is unambiguous: "5.1.2026" →
 * ["05/01/2026"].
 */
export function datePrefixesFromQuery(query: string): string[] | null {
  const q = query.trim();
  if (!DATE_LIKE.test(q)) return null;
  const parts = q.split(/[./-]/);
  const day = parts[0].padStart(2, "0");
  const month = parts[1] ?? "";
  const year = parts[2];
  const tail = year !== undefined ? `/${year}` : "";

  if (month.length === 1) {
    const padded = `${day}/0${month}${tail}`;
    return year !== undefined ? [padded] : [`${day}/${month}`, padded];
  }
  return [`${day}/${month}${tail}`];
}

/**
 * Builds the flat searchable index across every group/period/row.
 * Matches buildReviewSearchIndex() (js/14-search.js), extended to also carry
 * the comment so notes can be searched too.
 */
export function buildSearchIndex(
  groups: Group[],
  periods: Period[],
  rows: ClientRow[]
): SearchIndexItem[] {
  const groupById = new Map(groups.map((g) => [g.id, g]));
  const items: SearchIndexItem[] = [];

  for (const row of rows) {
    const customer = row.customer.trim();
    const city = row.city.trim();
    const comment = row.comment.trim();
    if (!customer && !city && !comment) continue;

    const { visit, visitDates } = describeVisit(row.visitDate, row.visitDays);

    const period = getPeriodById(periods, row.periodId);
    if (!period) continue;
    const group = groupById.get(period.groupId);
    if (!group) continue;

    items.push({
      groupId: group.id,
      periodId: period.id,
      rowId: row.id,
      groupName: group.name,
      groupArchived: group.archived,
      from: formatPeriodDate(period.fromDate),
      to: formatPeriodDate(period.toDate),
      year: getPeriodYear(period),
      customer,
      city,
      comment,
      visit,
      visitDates,
      amount: formatMoney(parseMoney(row.amount) || 0),
      expense: formatMoney(parseMoney(row.expense) || 0),
      status: row.status,
      updatedAt: row.updatedAt ?? 0,
    });
  }

  return items;
}

/**
 * Filters the index by a query against customer name, city/address, and
 * comment/notes (and visit days, when the query looks like a date) — partial, case-insensitive substring match. Results are
 * capped at 40, matching the old app's renderSearchResults limit.
 */
export function searchIndex(
  index: SearchIndexItem[],
  query: string,
  now: Date = new Date()
): SearchIndexItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const datePrefixes = datePrefixesFromQuery(q);

  const matches = index.filter(
    (item) =>
      item.customer.toLowerCase().includes(q) ||
      item.city.toLowerCase().includes(q) ||
      item.comment.toLowerCase().includes(q) ||
      // A typed date finds every client whose visit window covers that day.
      (datePrefixes !== null &&
        item.visitDates.some((d) => datePrefixes.some((pre) => d.startsWith(pre))))
  );

  // This year's clients first, then older years newest-first (undated last), so a long
  // list of matches can never push the current work out of the 40 shown.
  const thisYear = now.getFullYear();
  const rank = (y: number | null) => (y === null ? 2 : y === thisYear ? 0 : 1);
  matches.sort((a, b) => {
    const byRank = rank(a.year) - rank(b.year);
    if (byRank !== 0) return byRank;
    return rank(a.year) === 1 ? (b.year ?? 0) - (a.year ?? 0) : 0;
  });

  return matches.slice(0, 40);
}

/**
 * The "Visit:" line of a result as highlight parts. When the query is a
 * date, the part of the covered day that matches is marked — and for a
 * multi-day visit matched on a later day, that matched day is the one
 * shown ("11/03/2026 · 3 days from 10/03/2026"), so it is obvious why the
 * client came up.
 */
export function visitDisplayParts(
  item: Pick<SearchIndexItem, "visit" | "visitDates">,
  query: string
): HighlightPart[] {
  if (!item.visit) return [];
  const prefixes = datePrefixesFromQuery(query);
  if (prefixes) {
    const idx = item.visitDates.findIndex((d) => prefixes.some((p) => d.startsWith(p)));
    if (idx >= 0) {
      const day = item.visitDates[idx];
      const pre = prefixes.find((p) => day.startsWith(p)) ?? "";
      const total = item.visitDates.length;
      const tail =
        total === 1
          ? ""
          : idx === 0
            ? ` · ${t("common.days", { count: total })}`
            : ` · ${t("search.visit.daysFrom", { count: total, date: item.visitDates[0] })}`;
      return [
        { text: day.slice(0, pre.length), match: true },
        { text: day.slice(pre.length) + tail, match: false },
      ].filter((part) => part.text !== "");
    }
  }
  return [{ text: item.visit, match: false }];
}

export interface HighlightPart {
  text: string;
  match: boolean;
}

/**
 * Splits `text` into parts so the UI can safely render the matched
 * substring highlighted (React-safe equivalent of the old app's
 * highlightMatch(), without dangerouslySetInnerHTML).
 */
export function highlightParts(text: string, query: string): HighlightPart[] {
  if (!query.trim()) return [{ text, match: false }];

  const escaped = query.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${escaped})`, "ig");
  const pieces = text.split(regex);

  if (pieces.length === 1) return [{ text, match: false }];

  return pieces
    .filter((p) => p !== "")
    .map((piece) => ({
      text: piece,
      match: piece.toLowerCase() === query.trim().toLowerCase(),
    }));
}
