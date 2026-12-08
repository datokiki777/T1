import { useState } from "react";
import { createPortal } from "react-dom";
import { useAppStore } from "../../app/store";
import { formatMoney } from "../../shared/lib/calc";
import { formatPeriodDate } from "../../shared/lib/dates";
import { parseMoney } from "../../shared/lib/money";
import {
  addEntryPatch,
  entriesOf,
  entriesSum,
  removeEntryPatch,
  todayIso,
  type MoneyField,
} from "../../shared/lib/moneyEntries";
import { useBackToClose } from "../../shared/hooks/useBackToClose";
import { useT } from "../../i18n";
import styles from "./MoneyEntriesModal.module.css";
import { FixedLabel } from "../../i18n/FixedLabel";

/**
 * Informational log behind a client's Amount or Expense. In Edit mode it also
 * adds/removes entries (each add raises the row's total, so the number every
 * calculation reads stays the single source of truth). With `readOnly` (Review
 * mode) it is view-only. The date is a note: it never affects any calculation,
 * even when it falls outside the client's period.
 */
export function MoneyEntriesModal({
  rowId,
  field,
  readOnly = false,
  onClose,
}: {
  rowId: string;
  field: MoneyField;
  readOnly?: boolean;
  onClose: () => void;
}) {
  const t = useT();
  const row = useAppStore((s) => s.clientRows.find((r) => r.id === rowId));
  const updateRow = useAppStore((s) => s.updateClientRow);
  const [valueText, setValueText] = useState("");
  const [date, setDate] = useState(todayIso());
  const [comment, setComment] = useState("");
  useBackToClose(true, onClose);

  if (!row) return null;

  const entries = entriesOf(row, field);
  const total = Math.round(parseMoney(row[field]) || 0);
  const other = total - entriesSum(entries);
  const title = field === "amount" ? t("entries.title.amount") : t("entries.title.expense");

  function handleAdd() {
    if (!row) return;
    const patch = addEntryPatch(row, field, parseMoney(valueText), date || null, comment);
    if (!patch) return;
    updateRow(row.id, patch);
    setValueText("");
    setComment("");
  }

  function handleRemove(entryId: string) {
    if (!row) return;
    const patch = removeEntryPatch(row, field, entryId);
    if (patch) updateRow(row.id, patch);
  }

  return createPortal(
    <div
      className={styles.overlay}
      onClick={onClose}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className={styles.card} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className={styles.head}>
          <div className={styles.title}>{title}</div>
          <div className={styles.client}>{row.customer.trim() || t("common.client")}</div>
          <div className={styles.total}>
            {t("entries.total")}: <b className="js-money">{formatMoney(total)}</b>
          </div>
        </div>

        <div className={styles.list} data-testid="money-entries-list">
          {entries.length === 0 && other <= 0 && <div className={styles.empty}>{t("entries.empty")}</div>}
          {[...entries].reverse().map((e) => (
            <div key={e.id} className={styles.entry}>
              <div className={styles.entryMain}>
                <div className={styles.entryDate}>{e.date ? formatPeriodDate(e.date) : t("entries.noDate")}</div>
                {e.comment && <div className={styles.entryComment}>{e.comment}</div>}
              </div>
              <div className={styles.entryValue}>
                <b className="js-money">{formatMoney(e.value)}</b>
              </div>
              {!readOnly && (
                <button
                  type="button"
                  className={styles.removeEntry}
                  aria-label={t("entries.remove")}
                  title={t("entries.remove")}
                  onClick={() => handleRemove(e.id)}
                >
                  ✕
                </button>
              )}
            </div>
          ))}
          {other > 0 && (
            <div className={styles.entryOther}>
              <div className={styles.entryMain}>
                <div className={styles.entryComment}>{t("entries.other")}</div>
              </div>
              <div className={styles.entryValue}>
                <b className="js-money">{formatMoney(other)}</b>
              </div>
            </div>
          )}
        </div>

        {!readOnly && (
          <div className={styles.form}>
            <div className={styles.formRow}>
              <input
                className={styles.input}
                type="text"
                inputMode="numeric"
                value={valueText}
                placeholder={t("entries.valuePlaceholder")}
                aria-label={t("entries.valuePlaceholder")}
                autoComplete="chrome-off"
                autoCorrect="off"
                spellCheck={false}
                onChange={(e) => setValueText(e.target.value.replace(/\D/g, ""))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAdd();
                  }
                }}
              />
              <input
                className={styles.input}
                type="date"
                value={date}
                aria-label={t("entries.date")}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <input
              className={styles.input}
              type="text"
              value={comment}
              maxLength={300}
              placeholder={t("entries.commentPlaceholder")}
              aria-label={t("entries.commentPlaceholder")}
              autoComplete="chrome-off"
              spellCheck={false}
              onChange={(e) => setComment(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAdd();
                }
              }}
            />
            <div className={styles.hint}>{t("entries.dateNote")}</div>
          </div>
        )}

        <div className={styles.actions}>
          <button type="button" className={styles.closeBtn} onClick={onClose}>
            <FixedLabel k="common.close" />
          </button>
          {!readOnly && (
            <button type="button" className={styles.addBtn} onClick={handleAdd}>
              <FixedLabel k="client.add" />
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
