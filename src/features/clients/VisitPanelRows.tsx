import type { ClientRow } from "../../shared/types/domain";
import styles from "./ClientRowItem.module.css";

/**
 * The two optional rows under a client row in Edit mode: the visit
 * date/days panel and the 1-10 days picker modal. Pure presentation —
 * open/closed state and the save-with-validation logic stay in
 * ClientRowItem and are passed in.
 */
export function VisitPanelRows({
  row,
  panelOpen,
  onClosePanel,
  pickerOpen,
  onOpenPicker,
  onClosePicker,
  updateVisit,
}: {
  row: ClientRow;
  panelOpen: boolean;
  onClosePanel: () => void;
  pickerOpen: boolean;
  onOpenPicker: () => void;
  onClosePicker: () => void;
  updateVisit: (patch: { visitDate?: string | null; visitDays?: number | null }) => void | Promise<void>;
}) {
  return (
    <>
  {panelOpen && (
    <tr className={styles.visitPanelRow}>
      <td colSpan={6}>
        <div className={styles.visitPanel}>
          <label className={styles.visitPanelField}>
            <span>Date</span>
            <input
              type="date"
              value={row.visitDate ?? ""}
              onChange={(e) => {
                const visitDate = e.target.value || null;
                // Picking a date marks one day right away (a visit is at
                // least a day); a days value already chosen is kept.
                updateVisit(
                  visitDate && row.visitDays == null ? { visitDate, visitDays: 1 } : { visitDate }
                );
              }}
            />
          </label>
          <div className={styles.visitPanelField}>
            <span>Days</span>
            <button
              type="button"
              className={styles.daysPickerBtn}
              aria-label="Set number of days"
              onClick={() => onOpenPicker()}
            >
              {row.visitDays ?? "—"}
            </button>
          </div>
          <button
            type="button"
            className={styles.visitPanelClose}
            onClick={() => onClosePanel()}
          >
            Done
          </button>
        </div>
      </td>
    </tr>
  )}
  {pickerOpen && (
    <tr>
      <td colSpan={6} style={{ padding: 0, border: "none" }}>
        <div className={styles.daysModalOverlay} onClick={() => onClosePicker()}>
          <div className={styles.daysModalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.daysModalTitle}>How many days?</div>
            <div className={styles.daysGrid}>
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  className={row.visitDays === n ? styles.visitDayBtnActive : styles.visitDayBtn}
                  onClick={() => {
                    updateVisit({ visitDays: row.visitDays === n ? null : n });
                    onClosePicker();
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={styles.daysModalClose}
              onClick={() => onClosePicker()}
            >
              Cancel
            </button>
          </div>
        </div>
      </td>
    </tr>
  )}
    </>
  );
}
