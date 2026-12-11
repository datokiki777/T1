import { useMemo, type ReactNode } from "react";
import { useAppStore } from "../../app/store";
import { computeCarStats, listCars } from "../../shared/lib/carStats";
import { formatDateForRange } from "../../shared/lib/dates";
import { useT } from "../../i18n";
import styles from "./OverviewSection.module.css";

/**
 * The "Car" half of the Overview period card: pick a car, see its working
 * period and its overall totals — across every group (active and archived).
 * Group mode (the other half) lives in OverviewSection.
 */
export function CarStatsView({
  selectedKey,
  onSelect,
  money,
}: {
  selectedKey: string | null;
  onSelect: (key: string) => void;
  money: (n: number) => ReactNode;
}) {
  const t = useT();
  const groups = useAppStore((s) => s.groups);
  const periods = useAppStore((s) => s.periods);
  const rows = useAppStore((s) => s.clientRows);

  const cars = useMemo(() => listCars(periods), [periods]);
  const activeKey = cars.some((c) => c.key === selectedKey) ? selectedKey : (cars[0]?.key ?? null);
  const stats = useMemo(
    () => (activeKey ? computeCarStats(groups, periods, rows, activeKey) : null),
    [groups, periods, rows, activeKey]
  );

  if (!cars.length || !stats || !activeKey) {
    return <div className={styles.filteredEmpty}>{t("overview.noCars")}</div>;
  }

  return (
    <>
      <div className={styles.carChips}>
        {cars.map((c) => (
          <button
            key={c.key}
            type="button"
            className={c.key === activeKey ? `${styles.carChip} ${styles.carChipOn}` : styles.carChip}
            aria-pressed={c.key === activeKey}
            onClick={() => onSelect(c.key)}
          >
            <span data-raw-label>🚗 {c.label}</span>
          </button>
        ))}
      </div>

      <div className={styles.dateBox}>
        <div className={styles.dateRow}>
          <span className={styles.dateLabel}>{t("overview.workingPeriod")}</span>
          <span className={styles.dateBadges}>
            <span className={styles.durationBadge}>
              {stats.duration ? t("overview.duration", { months: stats.duration.months, days: stats.duration.days }) : "—"}
            </span>
            <span className={styles.durationBadge}>{t("overview.clientsCount", { count: stats.clientsCount })}</span>
          </span>
        </div>
        <div className={styles.dateValue}>
          {stats.min && stats.max ? `${formatDateForRange(stats.min)} → ${formatDateForRange(stats.max)}` : "—"}
        </div>
      </div>

      <div className={styles.monthly}>
        <div className={styles.monthlyHead}>
          <span>{t("overview.carTotal")}</span>
        </div>
        <div className={styles.monthlyGrid}>
          <div className={styles.monthRow}>
            <span>{t("overview.totalAmount")}</span>
            <b>{money(stats.totals.amount)}</b>
          </div>
          <div className={styles.monthRow}>
            <span>{t("overview.totalExpense")}</span>
            <b>{money(stats.totals.expense)}</b>
          </div>
          <div className={styles.monthRow}>
            <span>{t("overview.totalMyEur")}</span>
            <b>{money(stats.totals.myEur)}</b>
          </div>
        </div>
      </div>
    </>
  );
}
