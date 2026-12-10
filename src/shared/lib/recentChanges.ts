import type { SearchIndexItem } from "./search";

/** How many recently edited clients the "Last 5" button lists. */
export const RECENT_LIMIT = 5;

/**
 * The most recently edited clients across every group and period (active or
 * archived), newest first. Each item is one client, however many of its fields
 * changed. Clients with no known edit time (updatedAt 0) are never listed.
 */
export function recentlyChanged(index: SearchIndexItem[], limit: number = RECENT_LIMIT): SearchIndexItem[] {
  return index
    .filter((item) => item.updatedAt > 0)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, limit);
}

/** "10/12/2026 22:39" — same dd/mm/yyyy order as every other date in the app. */
export function formatChangedAt(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
