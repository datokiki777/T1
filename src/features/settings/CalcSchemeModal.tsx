import modalStyles from "../../shared/modal/ModalHost.module.css";
import glossaryStyles from "../../i18n/GlossaryModal.module.css";
import { useBackToClose } from "../../shared/hooks/useBackToClose";
import { FixedLabel } from "../../i18n/FixedLabel";
import { useT } from "../../i18n";
import { buildCalcScheme } from "../../shared/lib/calcRules";
import styles from "./CalcSchemeModal.module.css";

/** Scheme of how the numbers are built: a flow of boxes, then a worked table. */
export function CalcSchemeModal({ onClose }: { onClose: () => void }) {
  const t = useT();
  useBackToClose(true, onClose);
  const scheme = buildCalcScheme();
  const cols = scheme.columns.length;

  return (
    <div className={modalStyles.overlay} onClick={onClose}>
      <div
        className={`${modalStyles.card} ${glossaryStyles.card}`}
        role="dialog"
        aria-label={t("scheme.title")}
        onClick={(e) => e.stopPropagation()}
      >
        <p className={modalStyles.message} style={{ fontWeight: 700, fontSize: 16 }}>
          {t("scheme.title")}
        </p>
        <div className={styles.body}>
          <div className={styles.flow}>
            {scheme.flow.map((row, i) => (
              <div key={i} className={styles.flowStep}>
                {i > 0 && <span className={styles.arrow} aria-hidden="true">↓</span>}
                <div className={styles.flowRow}>
                  {row.map((n) => (
                    <div key={n.id} className={`${styles.node} ${styles[n.tone]} ${n.skipped ? styles.skipped : ""}`}>
                      <b>{t(n.title)}</b>
                      <span>{t(n.sub)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <h3 className={styles.sectionTitle}>{t("scheme.table.title")}</h3>
          <div className={styles.grid} style={{ gridTemplateColumns: `minmax(0,1.5fr) repeat(${cols}, minmax(0,1fr))` }}>
            <span />
            {scheme.columns.map((c) => (
              <span key={c} className={styles.colHead}>{t(c)}</span>
            ))}
            {scheme.rows.map((r) => (
              <div key={r.title} className={styles.rowGroup} data-skipped={r.skipped ? "true" : "false"}>
                <div className={styles.rowLabel}>
                  <b>{t(r.title)}</b>
                  <span>{t(r.sub)}</span>
                </div>
                {r.cells.map((c, i) => (
                  <span key={i} className={r.skipped && i < 2 ? styles.struck : styles.cell}>{c}</span>
                ))}
              </div>
            ))}
            <div className={styles.rowGroup}>
              <b className={styles.totalLabel}>{t("scheme.total")}</b>
              {scheme.total.map((c, i) => (
                <b key={i} className={styles.totalCell}>{c}</b>
              ))}
            </div>
          </div>
        </div>
        <button type="button" className={glossaryStyles.close} onClick={onClose}>
          <FixedLabel k="common.close" />
        </button>
      </div>
    </div>
  );
}
