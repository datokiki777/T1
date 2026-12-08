import { useMemo } from "react";
import modalStyles from "../shared/modal/ModalHost.module.css";
import { useBackToClose } from "../shared/hooks/useBackToClose";
import { getHandGlossary, getLocale, t, useT } from "./index";
import { getRecordedCuts } from "./abbreviations";
import styles from "./GlossaryModal.module.css";
import { FixedLabel } from "./FixedLabel";

/** Lists every short form used in the current language with its full word. */
export function GlossaryModal({ onClose }: { onClose: () => void }) {
  const tr = useT();
  useBackToClose(true, onClose);
  const rows = useMemo(() => {
    const locale = getLocale();
    const hand = getHandGlossary(locale);
    const seen = new Set(hand.map((r) => `${r.shown}|${r.full}`));
    const auto = getRecordedCuts(locale, t).filter((r) => !seen.has(`${r.shown}|${r.full}`));
    return [...hand, ...auto];
  }, []);

  return (
    <div className={modalStyles.overlay} onClick={onClose}>
      <div
        className={`${modalStyles.card} ${styles.card}`}
        role="dialog"
        aria-label={tr("glossary.title")}
        onClick={(e) => e.stopPropagation()}
      >
        <p className={modalStyles.message} style={{ fontWeight: 700, fontSize: 16 }}>
          {tr("glossary.title")}
        </p>
        <p className={styles.hint}>{tr("glossary.hint")}</p>
        <ul className={styles.list}>
          {rows.map((r) => (
            <li key={`${r.shown}|${r.full}`} className={styles.row}>
              <b className={styles.short}>{r.shown}</b>
              <span className={styles.dash}>—</span>
              <span className={styles.full}>{r.full}</span>
            </li>
          ))}
        </ul>
        <button type="button" className={styles.close} onClick={onClose}>
          <FixedLabel k="common.close" />
        </button>
      </div>
    </div>
  );
}
