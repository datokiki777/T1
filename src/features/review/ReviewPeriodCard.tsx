import { useMemo, useRef, useState } from "react";
import { computePeriodTotalsForGroup, formatMoney } from "../../shared/lib/calc";
import { parseMoney } from "../../shared/lib/money";
import { formatPeriodDate, getPeriodPaidStatus, isPeriodCurrentToday } from "../../shared/lib/dates";
import { STATUS_LABEL } from "../../shared/lib/statuses";
import { looksLikeUrl } from "../../shared/lib/url";
import { isVisitCurrentToday } from "../../shared/lib/visit";
import { useOpenClientInEdit } from "../navigation/useOpenClientInEdit";
import { useBackToClose } from "../../shared/hooks/useBackToClose";
import type { ClientRow, Group, Period } from "../../shared/types/domain";
import { YearChip } from "../../shared/ui/YearMarks";
import styles from "./ReviewList.module.css";
import { ChevronBadge } from "../../shared/ui/ChevronBadge";
import { useT } from "../../i18n";
import { MoneyEntriesModal } from "../clients/MoneyEntriesModal";
import type { MoneyField } from "../../shared/lib/moneyEntries";
import { FixedLabel } from "../../i18n/FixedLabel";

/** How long a press must be held before jumping to that client in Edit
 * mode counts as intentional (ms) — same threshold as the group
 * switcher's own long-press menu. A plain tap here only ever expands/
 * collapses the period card (native <details>), never navigates. */
const CLIENT_LONG_PRESS_MS = 500;

/** One period in Review mode: collapsible card with its totals, paid-weeks
 * badge, client list (long-press jumps to Edit) and the visit-date modal. */
export function ReviewPeriodCard({
  period,
  rows,
  group,
  groupPeriods,
  allRows,
}: {
  period: Period;
  rows: ClientRow[];
  group: Group;
  groupPeriods: Period[];
  allRows: ClientRow[];
}) {
  const t = useT();
  const totals = useMemo(
    () => computePeriodTotalsForGroup(period, group, groupPeriods, allRows),
    [period, group, groupPeriods, allRows]
  );
  const openClientInEdit = useOpenClientInEdit();
  const pressTimer = useRef<number | null>(null);
  const [visitModalRowId, setVisitModalRowId] = useState<string | null>(null);
  const visitModalRow = rows.find((r) => r.id === visitModalRowId) ?? null;
  const [entriesModal, setEntriesModal] = useState<{ rowId: string; field: MoneyField } | null>(null);
  // Controlled <details>, so Android Back can fold the card (and its visit
  // modal, topmost first) instead of leaving the app.
  const [open, setOpen] = useState(false);
  useBackToClose(open, () => setOpen(false));
  useBackToClose(visitModalRowId !== null, () => setVisitModalRowId(null));

  function clearPressTimer() {
    if (pressTimer.current !== null) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  }

  function startLongPress(rowId: string) {
    clearPressTimer();
    pressTimer.current = window.setTimeout(() => {
      openClientInEdit({
        rowId,
        periodId: period.id,
        groupId: group.id,
        groupArchived: group.archived,
      });
    }, CLIENT_LONG_PRESS_MS);
  }

  return (
    <details
      className={isPeriodCurrentToday(period) ? `${styles.periodCard} ${styles.periodCardCurrent}` : styles.periodCard}
      open={open}
    >
      <summary
        className={isPeriodCurrentToday(period) ? styles.periodSummaryCurrent : styles.periodSummary}
        onClick={(e) => {
          e.preventDefault();
          setOpen((v) => !v);
        }}
      >
        <div className={styles.periodTop}>
        <div className={styles.periodHead}>
          <ChevronBadge open={open} />
          <div className={styles.periodMeta}>
            <div className={styles.periodRange}>
              {formatPeriodDate(period.fromDate)} → {formatPeriodDate(period.toDate)}{" "}
              <YearChip period={period} />
            </div>
            <div className={styles.periodMini}>
              {t("review.clients", { count: rows.length })}{period.carNumber ? ` · 🚗 ${period.carNumber}` : ""}
            </div>
          </div>
        </div>
          {(() => {
            const { spanWeeks, fullyPaid } = getPeriodPaidStatus(period);
            if (spanWeeks === null) return null;
            return (
              <span className={fullyPaid ? styles.badgePaid : styles.badgeUnpaid}>
                💰 {t("period.weeksShort", { n: period.paidWeeks ?? 0 })} / {t("period.weeksShort", { n: spanWeeks })}
              </span>
            );
          })()}
        </div>
        <div className={styles.periodSums}>
          <span className={styles.badge}>
            {t("money.amount")}: <b className="js-money">{formatMoney(totals.amount)}</b>
          </span>
          <span className={styles.badge}>
            {t("money.expense")}: <b className="js-money">{formatMoney(totals.expense)}</b>
          </span>
          <span className={styles.badge}>
            {t("money.myEur")}: <b className="js-money">{formatMoney(totals.myEur)}</b>
          </span>
        </div>
      </summary>

      <div className={styles.clientList}>
        {rows.length === 0 && <div className={styles.hint}>{t("review.noClients")}</div>}
        {rows.map((row) => (
          <div
            key={row.id}
            className={
              isVisitCurrentToday(row.visitDate, row.visitDays)
                ? `${styles.clientItem} ${styles.clientItemCurrent}`
                : styles.clientItem
            }
            onPointerDown={() => startLongPress(row.id)}
            onPointerUp={clearPressTimer}
            onPointerLeave={clearPressTimer}
            onPointerCancel={clearPressTimer}
          >
            <div className={styles.clientMain}>
              <div className={styles.clientNameRow}>
                <span className={styles.clientName}>{row.customer.trim() || "Client"}</span>
                {row.status !== "none" && (
                  <span className={styles[`status_${row.status}`]}>{STATUS_LABEL[row.status]}</span>
                )}
                <button
                  type="button"
                  className={row.visitDate || row.visitDays ? styles.visitIconSet : styles.visitIcon}
                  aria-label={t("review.visit.view")}
                  title={t("review.visit.view")}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setVisitModalRowId((cur) => (cur === row.id ? null : row.id));
                  }}
                >
                  📅
                </button>
              </div>
              <div className={styles.clientCity}>
                {t("review.city")}{" "}
                {looksLikeUrl(row.city) ? (
                  <a
                    href={row.city.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.clientCityLink}
                    aria-label={t("review.openMaps")}
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    {t("review.openInMaps")}
                  </a>
                ) : (
                  <b>{row.city.trim() || "—"}</b>
                )}
              </div>
              {row.comment.trim() && (
                <div className={styles.clientComment}>
                  <span aria-hidden="true">✎</span> {row.comment.trim()}
                </div>
              )}
            </div>
            <div className={styles.clientValues}>
              {(["amount", "expense"] as const).map((field) => (
                <button
                  key={field}
                  type="button"
                  className={styles.moneyBtn}
                  aria-label={field === "amount" ? t("entries.view.amount") : t("entries.view.expense")}
                  title={field === "amount" ? t("entries.view.amount") : t("entries.view.expense")}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setEntriesModal({ rowId: row.id, field });
                  }}
                >
                  {field === "amount" ? t("money.amount") : t("money.expense")}:{" "}
                  <b className="js-money">{formatMoney(parseMoney(row[field]) || 0)}</b>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {entriesModal && (
        <MoneyEntriesModal
          rowId={entriesModal.rowId}
          field={entriesModal.field}
          readOnly
          onClose={() => setEntriesModal(null)}
        />
      )}

      {visitModalRow && (
        <div
          className={styles.visitModalOverlay}
          onClick={() => setVisitModalRowId(null)}
        >
          <div className={styles.visitModalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.visitModalTitle}>
              📅 {visitModalRow.customer.trim() || t("common.client")}
            </div>
            {visitModalRow.visitDate || visitModalRow.visitDays ? (
              <div className={styles.visitModalBody}>
                {visitModalRow.visitDate
                  ? formatPeriodDate(visitModalRow.visitDate)
                  : t("review.visit.noDate")}
                {visitModalRow.visitDays ? ` · ${t("common.days", { count: visitModalRow.visitDays })}` : ""}
              </div>
            ) : (
              <div className={styles.visitModalEmpty}>{t("review.visit.none")}</div>
            )}
            <button
              type="button"
              className={styles.visitModalClose}
              onClick={() => setVisitModalRowId(null)}
            >
              <FixedLabel k="common.close" />
            </button>
          </div>
        </div>
      )}
    </details>
  );
}
