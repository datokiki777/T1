import { isVisitCurrentToday } from "../../shared/lib/visit";
import { Fragment, useState } from "react";
import { useAppStore } from "../../app/store";
import { confirmDialog, promptDialog } from "../../shared/modal/modalStore";
import { parseMoney } from "../../shared/lib/money";
import { parseDateOnly } from "../../shared/lib/dates";
import { getVisitProblem } from "../../shared/lib/visit";
import { VisitPanelRows } from "./VisitPanelRows";
import styles from "./ClientRowItem.module.css";
import { STATUS_LABEL_ICON, isExcludedFromTotals } from "../../shared/lib/statuses";
import { useBackToClose } from "../../shared/hooks/useBackToClose";
import { useT, type TranslationKey } from "../../i18n";
import { FixedLabel } from "../../i18n/FixedLabel";

export function ClientRowItem({
  rowId,
  sortMode = false,
  isFirst = false,
  isLast = false,
}: {
  rowId: string;
  sortMode?: boolean;
  isFirst?: boolean;
  isLast?: boolean;
}) {
  const t = useT();
  const row = useAppStore((s) => s.clientRows.find((r) => r.id === rowId));
  const updateRow = useAppStore((s) => s.updateClientRow);
  const removeRow = useAppStore((s) => s.removeClientRow);
  const cycleStatus = useAppStore((s) => s.cycleRowStatus);
  const moveRow = useAppStore((s) => s.moveClientRow);
  const isHighlighted = useAppStore((s) => s.highlightedRowId === rowId);
  const confirmDestructive = useAppStore((s) => s.settings.confirmDestructiveActions);
  const [commentOpen, setCommentOpen] = useState(false);
  const [visitPanelOpen, setVisitPanelOpen] = useState(false);
  const [daysPickerOpen, setDaysPickerOpen] = useState(false);
  useBackToClose(commentOpen, () => setCommentOpen(false));
  useBackToClose(visitPanelOpen, () => setVisitPanelOpen(false));
  useBackToClose(daysPickerOpen, () => setDaysPickerOpen(false));
  const highlightPeriodDates = useAppStore((s) => s.highlightPeriodDates);
  // Expense value from before the last "+" add, so it can be undone.
  const [expenseUndo, setExpenseUndo] = useState<string | null>(null);

  if (!row) return null;

  async function handleRemove() {
    if (!row) return;
    if (
      confirmDestructive &&
      !(await confirmDialog(t("client.confirmDelete", { name: row.customer || t("client.unnamed") }), { danger: true }))
    ) {
      return;
    }
    removeRow(row.id);
  }

  // "+" next to Expense: add another cost on top of what is already there
  // (100 + 36 + 45 ...) without retyping the total.
  async function handleAddExpense() {
    if (!row) return;
    const answer = await promptDialog(
      row.expense ? t("client.addExpenseNow", { value: row.expense }) : t("client.addExpense"),
      "",
      { confirmLabel: t("client.add"), inputMode: "numeric" }
    );
    if (answer === null) return;
    const added = Math.round(parseMoney(answer));
    if (!Number.isFinite(added) || added <= 0) return;

    // Read the current value fresh — it may have changed while the dialog was open.
    const fresh = useAppStore.getState().clientRows.find((r) => r.id === row.id);
    if (!fresh) return;
    const current = Math.round(parseMoney(fresh.expense));
    setExpenseUndo(fresh.expense);
    updateRow(row.id, { expense: String((Number.isFinite(current) ? current : 0) + added) });
  }

  // Checks the visit date/days against the period's own date range BEFORE
  // saving anything. If it doesn't fit, asks first: "Edit period" saves the
  // new value and jumps to the period's dates to correct them; "Keep as is"
  // means keep the PERIOD as it is — so the out-of-range entry is discarded
  // entirely, leaving the row exactly as it was (not saved, then silently
  // "kept" — genuinely never written).
  async function updateVisit(patch: { visitDate?: string | null; visitDays?: number | null }) {
    if (!row) return;

    const period = useAppStore.getState().periods.find((p) => p.id === row.periodId);
    const from = parseDateOnly(period?.fromDate);
    const to = parseDateOnly(period?.toDate);
    if (!period || !from || !to || to < from) {
      updateRow(row.id, patch);
      return;
    }

    const problem = getVisitProblem({
      periodFrom: from,
      periodTo: to,
      visitDate: parseDateOnly(patch.visitDate !== undefined ? patch.visitDate : row.visitDate),
      visitDays: patch.visitDays !== undefined ? patch.visitDays : row.visitDays,
    });
    if (!problem) {
      updateRow(row.id, patch);
      return;
    }

    const goEdit = await confirmDialog(t("visit.problem.fix", { problem }), {
      confirmLabel: t("visit.problem.editPeriod"),
      cancelLabel: t("visit.problem.keep"),
    });
    if (!goEdit) return; // Period kept as is -> the out-of-range entry is never saved.

    updateRow(row.id, patch);
    setVisitPanelOpen(false);
    setTimeout(() => {
      document
        .querySelector(`[data-period-dates="${period.id}"]`)
        ?.scrollIntoView?.({ behavior: "smooth", block: "center" });
      highlightPeriodDates(period.id);
    }, 80);
  }

  return (
    <Fragment>
    <tr
      data-row-id={row.id}
      className={
        [
          isExcludedFromTotals(row.status) && styles.wrongRow,
          isVisitCurrentToday(row.visitDate, row.visitDays) && styles.currentRow,
          isHighlighted && styles.highlighted,
        ]
          .filter(Boolean)
          .join(" ") || undefined
      }
    >
      <td className={styles.customerCell}>
        <input
          className={styles.input}
          value={row.customer}
          placeholder={t("client.namePlaceholder")}
          autoComplete="chrome-off"
          autoCorrect="off"
          autoCapitalize="words"
          spellCheck={false}
          onChange={(e) => updateRow(row.id, { customer: e.target.value })}
        />
        <button
          type="button"
          className={styles.commentRow}
          onClick={() => setCommentOpen((v) => !v)}
          aria-expanded={commentOpen}
        >
          <span className={styles.commentIcon} aria-hidden="true">
            ✎
          </span>
          <span className={styles.commentLabel}>{t("client.comment")}</span>
          <span className={row.comment ? styles.commentStateSaved : styles.commentStateEmpty}>
            {row.comment ? t("client.comment.saved") : t("client.comment.add")}
          </span>
          <span className={styles.commentChevron} aria-hidden="true">
            {commentOpen ? "⌄" : "›"}
          </span>
        </button>
        {commentOpen && (
          <textarea
            className={styles.commentInput}
            rows={2}
            maxLength={1000}
            placeholder={t("client.comment.placeholder")}
            value={row.comment}
            onChange={(e) => updateRow(row.id, { comment: e.target.value })}
          />
        )}
      </td>
      <td>
        <input
          className={styles.input}
          type="text"
          inputMode="numeric"
          value={row.amount}
          placeholder="0"
          autoComplete="chrome-off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          onChange={(e) => updateRow(row.id, { amount: e.target.value.replace(/\D/g, "") })}
        />
      </td>
      <td>
        <div className={styles.moneyField}>
          <input
            className={styles.input}
            type="text"
            inputMode="numeric"
            value={row.expense}
            placeholder="0"
            autoComplete="chrome-off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            onChange={(e) => {
              setExpenseUndo(null);
              updateRow(row.id, { expense: e.target.value.replace(/\D/g, "") });
            }}
          />
          <button
            type="button"
            className={styles.addExpenseBtn}
            aria-label={t("client.addExpense")}
            title={t("client.addExpense")}
            onClick={handleAddExpense}
          >
            +
          </button>
          {expenseUndo !== null && (
            <button
              type="button"
              className={styles.undoExpenseBtn}
              aria-label={t("client.undoExpense")}
              title={t("client.undoExpense")}
              onClick={() => {
                updateRow(row.id, { expense: expenseUndo });
                setExpenseUndo(null);
              }}
            >
              ↶
            </button>
          )}
        </div>
      </td>
      <td>
        <input
          className={styles.input}
          value={row.city}
          placeholder={t("client.cityPlaceholder")}
          autoComplete="chrome-off"
          autoCorrect="off"
          autoCapitalize="words"
          spellCheck={false}
          onChange={(e) => updateRow(row.id, { city: e.target.value })}
        />
      </td>
      <td>
        <button
          className={styles[`status_${row.status}`]}
          type="button"
          onClick={() => cycleStatus(row.id)}
        >
          {row.status === "none" ? STATUS_LABEL_ICON.none : <FixedLabel k={`status.${row.status}.icon` as TranslationKey} />}
        </button>
      </td>
      <td>
        <div className={styles.actionsCell}>
          <button
            type="button"
            className={row.visitDate || row.visitDays ? styles.visitBtnSet : styles.visitBtn}
            aria-expanded={visitPanelOpen}
            aria-label={t("client.visit.set")}
            title={t("client.visit.set")}
            onClick={() => setVisitPanelOpen((v) => !v)}
          >
            📅
          </button>
          {sortMode && (
            <span className={styles.moveButtons}>
              <button
                className={styles.moveBtn}
                type="button"
                disabled={isFirst}
                aria-label={t("client.moveUp")}
                onClick={() => moveRow(row.id, "up")}
              >
                ▲
              </button>
              <button
                className={styles.moveBtn}
                type="button"
                disabled={isLast}
                aria-label={t("client.moveDown")}
                onClick={() => moveRow(row.id, "down")}
              >
                ▼
              </button>
            </span>
          )}
          <button className={styles.removeBtn} type="button" onClick={handleRemove}>
            <FixedLabel k="client.remove" />
          </button>
        </div>
      </td>
    </tr>
    <VisitPanelRows
      row={row}
      panelOpen={visitPanelOpen}
      onClosePanel={() => setVisitPanelOpen(false)}
      pickerOpen={daysPickerOpen}
      onOpenPicker={() => setDaysPickerOpen(true)}
      onClosePicker={() => setDaysPickerOpen(false)}
      updateVisit={updateVisit}
    />
    </Fragment>
  );
}
