import { useState } from "react";
import { useAppStore } from "../../app/store";
import { BackupPanel } from "../backup/BackupPanel";
import { CloudSyncSettings } from "../../firebase/CloudSyncSettings";
import { NumericTextField } from "../../shared/ui/NumericTextField";
import packageJson from "../../../package.json";
import styles from "./SettingsPanel.module.css";
import { useBackToClose } from "../../shared/hooks/useBackToClose";
import { THEME_CHOICES, setTheme, useTheme } from "../../theme";
import { LOCALES, getHandGlossary, getLocale, setLocale, useT } from "../../i18n";
import { CalcRulesModal } from "./CalcRulesModal";
import { CalcSchemeModal } from "./CalcSchemeModal";
import { GlossaryModal } from "../../i18n/GlossaryModal";
import { rich } from "../../i18n/rich";
import { FixedLabel } from "../../i18n/FixedLabel";

const CURRENCY_OPTIONS = [
  { symbol: "€", labelKey: "currency.eur" },
  { symbol: "$", labelKey: "currency.usd" },
  { symbol: "£", labelKey: "currency.gbp" },
  { symbol: "₾", labelKey: "currency.gel" },
  { symbol: "₽", labelKey: "currency.rub" },
] as const;

const CLEAR_CONFIRM_PHRASE = "DELETE";

export function SettingsPanel() {
  const t = useT();
  const theme = useTheme();
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const clearAllData = useAppStore((s) => s.clearAllData);
  const groupsCount = useAppStore((s) => s.groups.length);
  const periodsCount = useAppStore((s) => s.periods.length);
  const rowsCount = useAppStore((s) => s.clientRows.length);

  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [schemeOpen, setSchemeOpen] = useState(false);
  const [clearConfirmText, setClearConfirmText] = useState("");
  const [clearing, setClearing] = useState(false);
  const [cleared, setCleared] = useState(false);
  const [currencyPickerOpen, setCurrencyPickerOpen] = useState(false);
  useBackToClose(currencyPickerOpen, () => setCurrencyPickerOpen(false));
  const currentCurrency =
    CURRENCY_OPTIONS.find((opt) => opt.symbol === settings.currencySymbol) ?? CURRENCY_OPTIONS[0];

  const canClear = clearConfirmText.trim() === CLEAR_CONFIRM_PHRASE;

  async function handleClearAllData() {
    if (!canClear) return;
    setClearing(true);
    try {
      await clearAllData();
      setClearConfirmText("");
      setCleared(true);
      setTimeout(() => setCleared(false), 3000);
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className={styles.wrap}>
      <section className={styles.card}>
        <h2 className={styles.cardTitle}>{t("settings.theme.title")}</h2>
        <div className={styles.langRow} role="radiogroup" aria-label={t("settings.theme.title")}>
          {THEME_CHOICES.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={theme === c.id}
              disabled={!c.ready}
              className={theme === c.id ? styles.langBtnActive : styles.langBtn}
              onClick={() => setTheme(c.id)}
            >
              <FixedLabel k={`settings.theme.${c.id}` as const} />
            </button>
          ))}
        </div>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>{t("settings.language.title")}</h2>
        <div className={styles.langRow} role="radiogroup" aria-label={t("settings.language.title")}>
          {LOCALES.map((l) => (
            <button
              key={l.id}
              type="button"
              role="radio"
              aria-checked={getLocale() === l.id}
              className={getLocale() === l.id ? styles.langBtnActive : styles.langBtn}
              onClick={() => setLocale(l.id)}
            >
              {l.label}
            </button>
          ))}
        </div>
        {/* Always takes its place (hidden when the language has no abbreviations)
            so the card is the same height in every language. */}
        <button
          type="button"
          className={styles.langBtn}
          style={{ marginTop: 10, width: "100%", visibility: getHandGlossary().length > 0 ? "visible" : "hidden" }}
          aria-hidden={getHandGlossary().length === 0}
          tabIndex={getHandGlossary().length > 0 ? 0 : -1}
          onClick={() => setGlossaryOpen(true)}
        >
          <FixedLabel k="settings.language.explain" />
        </button>
        {glossaryOpen && <GlossaryModal onClose={() => setGlossaryOpen(false)} />}
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>{t("settings.calc.title")}</h2>
        <div className={styles.langRow}>
          <button type="button" className={styles.langBtn} style={{ flex: 1 }} onClick={() => setCalcOpen(true)}>
            <FixedLabel k="settings.calc.open" />
          </button>
          <button type="button" className={styles.langBtn} style={{ flex: 1 }} onClick={() => setSchemeOpen(true)}>
            <FixedLabel k="settings.calc.scheme" />
          </button>
        </div>
        {calcOpen && <CalcRulesModal onClose={() => setCalcOpen(false)} />}
        {schemeOpen && <CalcSchemeModal onClose={() => setSchemeOpen(false)} />}
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>{t("settings.defaults.title")}</h2>
        <div className={styles.fieldRow}>
          <label className={styles.field}>
            <span>{t("settings.defaults.salaryMonth")}</span>
            <NumericTextField
              syncKey="app-settings"
              value={settings.defaultSalary}
              onChange={(n) => updateSettings({ defaultSalary: n })}
            />
          </label>
        </div>
        <p className={styles.hint}>
          {t("settings.defaults.hintT1")}
        </p>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>{t("settings.currency.title")}</h2>
        <div className={styles.field}>
          <span>{t("settings.currency.symbol")}</span>
          <button
            type="button"
            className={styles.currencyPickerBtn}
            onClick={() => setCurrencyPickerOpen(true)}
          >
            {t(currentCurrency.labelKey)}
          </button>
        </div>
        {currencyPickerOpen && (
          <div
            className={styles.currencyModalOverlay}
            onClick={() => setCurrencyPickerOpen(false)}
          >
            <div className={styles.currencyModalCard} onClick={(e) => e.stopPropagation()}>
              <div className={styles.currencyModalTitle}>{t("settings.currency.choose")}</div>
              <div className={styles.currencyModalList}>
                {CURRENCY_OPTIONS.map((opt) => (
                  <button
                    key={opt.symbol}
                    type="button"
                    className={
                      opt.symbol === settings.currencySymbol
                        ? styles.currencyOptionActive
                        : styles.currencyOption
                    }
                    onClick={() => {
                      updateSettings({ currencySymbol: opt.symbol });
                      setCurrencyPickerOpen(false);
                    }}
                  >
                    {t(opt.labelKey)}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className={styles.currencyModalClose}
                onClick={() => setCurrencyPickerOpen(false)}
              >
                <FixedLabel k="common.cancel" />
              </button>
            </div>
          </div>
        )}
        <p className={styles.hint}>
          {t("settings.currency.hint")}
        </p>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>{t("settings.confirm.title")}</h2>
        <label className={styles.toggleRow}>
          <input
            type="checkbox"
            checked={settings.confirmDestructiveActions}
            onChange={(e) => updateSettings({ confirmDestructiveActions: e.target.checked })}
          />
          <span>{t("settings.confirm.label")}</span>
        </label>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>{t("settings.cloud.title")}</h2>
        <CloudSyncSettings />
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>{t("settings.backup.title")}</h2>
        <BackupPanel />
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>{t("settings.info.title")}</h2>
        <div className={styles.infoGrid}>
          <span>{t("settings.info.name")}</span>
          <span>{packageJson.name}</span>
          <span>{t("settings.info.version")}</span>
          <span>
            {packageJson.version} <span style={{ color: "var(--text-muted)" }}>({__BUILD_ID__})</span>
          </span>
          <span>{t("settings.info.built")}</span>
          <span>{new Date(__BUILD_TIME__).toLocaleString()}</span>
          <span>{t("settings.info.data")}</span>
          <span>
            {t("settings.info.groups", { count: groupsCount })} · {t("review.periods", { count: periodsCount })} ·{" "}
            {t("review.clients", { count: rowsCount })}
          </span>
        </div>
      </section>

      <section className={`${styles.card} ${styles.dangerCard}`}>
        <h2 className={styles.cardTitle}>{t("settings.clear.title")}</h2>
        <p className={styles.hint}>
          {rich(t("settings.clear.hint", { phrase: CLEAR_CONFIRM_PHRASE }), {
            b: (c) => <b>{c}</b>,
            code: (c) => <code>{c}</code>,
          })}
        </p>
        <div className={styles.clearRow}>
          <input
            type="text"
            className={styles.clearInput}
            value={clearConfirmText}
            onChange={(e) => setClearConfirmText(e.target.value)}
            placeholder={CLEAR_CONFIRM_PHRASE}
            aria-label={t("settings.clear.aria", { phrase: CLEAR_CONFIRM_PHRASE })}
          />
          <button
            type="button"
            className={styles.clearBtn}
            disabled={!canClear || clearing}
            onClick={handleClearAllData}
          >
            {clearing ? t("settings.clear.busy") : t("settings.clear.title")}
          </button>
        </div>
        {cleared && <div className={styles.clearedMessage}>{t("settings.clear.done")}</div>}
      </section>
    </div>
  );
}
