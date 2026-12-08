import modalStyles from "../../shared/modal/ModalHost.module.css";
import glossaryStyles from "../../i18n/GlossaryModal.module.css";
import { useBackToClose } from "../../shared/hooks/useBackToClose";
import { useT } from "../../i18n";
import { CALC_INTRO_PARAMS, CALC_RULES } from "../../shared/lib/calcRules";
import styles from "./CalcRulesModal.module.css";
import { FixedLabel } from "../../i18n/FixedLabel";

/** "How it's calculated": every rule with an example computed by the real maths. */
export function CalcRulesModal({ onClose }: { onClose: () => void }) {
  const t = useT();
  useBackToClose(true, onClose);

  return (
    <div className={modalStyles.overlay} onClick={onClose}>
      <div
        className={`${modalStyles.card} ${glossaryStyles.card}`}
        role="dialog"
        aria-label={t("calc.title")}
        onClick={(e) => e.stopPropagation()}
      >
        <p className={modalStyles.message} style={{ fontWeight: 700, fontSize: 16 }}>
          {t("calc.title")}
        </p>
        <p className={glossaryStyles.hint}>{t("calc.intro", CALC_INTRO_PARAMS)}</p>
        <ul className={styles.list}>
          {CALC_RULES.map((rule) => (
            <li key={rule.id} className={styles.rule} data-rule={rule.id}>
              <b className={styles.ruleTitle}>{t(rule.title)}</b>
              <span className={styles.ruleText}>{t(rule.text, rule.example())}</span>
            </li>
          ))}
        </ul>
        <button type="button" className={glossaryStyles.close} onClick={onClose}>
          <FixedLabel k="common.close" />
        </button>
      </div>
    </div>
  );
}
