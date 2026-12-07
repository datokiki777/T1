import type { DoneStatus, StatusCounts } from "../types/domain";
import { t } from "../../i18n";

/**
 * The single list of client statuses. Anything that needs "all statuses",
 * their labels, their order, or which one is excluded from totals reads it
 * from here — so adding or renaming a status is one place, not a hunt.
 * (CSS class names per status still live in each component's module.)
 */

/** Statuses that are counted and shown in badges (everything but "none"), in display order. */
export const COUNTED_STATUSES = ["unpaid", "done", "fail", "fixed", "wrong"] as const satisfies readonly DoneStatus[];

/** Every valid stored status, in the order the status button cycles. */
export const ALL_STATUSES: DoneStatus[] = ["none", ...COUNTED_STATUSES];

/**
 * Plain label ("" for none) — badges, search results, PDF export.
 * Getters, not values: the text is looked up each time it is read, so it
 * follows the current language (and never freezes at import time).
 */
export const STATUS_LABEL: Record<DoneStatus, string> = {
  none: "",
  get unpaid() { return t("status.unpaid"); },
  get done() { return t("status.done"); },
  get fail() { return t("status.fail"); },
  get fixed() { return t("status.fixed"); },
  get wrong() { return t("status.wrong"); },
};

/** Label with a leading symbol — the Edit-mode status button. */
export const STATUS_LABEL_ICON: Record<DoneStatus, string> = {
  none: "—",
  get unpaid() { return t("status.unpaid.icon"); },
  get done() { return t("status.done.icon"); },
  get fail() { return t("status.fail.icon"); },
  get fixed() { return t("status.fixed.icon"); },
  get wrong() { return t("status.wrong.icon"); },
};

/** Rows with this status are left out of every money total. */
export function isExcludedFromTotals(status: DoneStatus): boolean {
  return status === "wrong";
}

export function emptyStatusCounts(): StatusCounts {
  return { done: 0, fail: 0, fixed: 0, wrong: 0, unpaid: 0 };
}
