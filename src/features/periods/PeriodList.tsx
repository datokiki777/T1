import { Fragment, useMemo } from "react";
import { useAppStore } from "../../app/store";
import { sortPeriodsByDate } from "../../shared/lib/dates";
import { getYearBreaks } from "../../shared/lib/yearMarks";
import { YearDivider } from "../../shared/ui/YearMarks";
import { PeriodCard } from "./PeriodCard";
import styles from "./PeriodList.module.css";
import { useT } from "../../i18n";
import { FixedLabel } from "../../i18n/FixedLabel";

export function PeriodList() {
  const t = useT();
  const activeGroupId = useAppStore((s) => s.activeGroupId);
  const allPeriods = useAppStore((s) => s.periods);
  const addPeriod = useAppStore((s) => s.addPeriod);
  const addClientRow = useAppStore((s) => s.addClientRow);
  const requestExpandPeriod = useAppStore((s) => s.requestExpandPeriod);

  const periods = useMemo(
    () => sortPeriodsByDate(allPeriods.filter((p) => p.groupId === activeGroupId)),
    [allPeriods, activeGroupId]
  );

  const yearBreaks = useMemo(() => getYearBreaks(periods), [periods]);

  // The FAB always targets the newest period (by From date; an undated
  // period never wins "newest" just by virtue of sorting last for
  // display purposes) — not just whichever period happens to be first.
  const newestPeriod = useMemo(() => {
    return periods.reduce<(typeof periods)[number] | undefined>((newest, p) => {
      if (!newest) return p;
      const newestTime = newest.fromDate ? Date.parse(newest.fromDate) : -Infinity;
      const pTime = p.fromDate ? Date.parse(p.fromDate) : -Infinity;
      if (pTime !== newestTime) return pTime > newestTime ? p : newest;
      return p.createdAt > newest.createdAt ? p : newest;
    }, undefined);
  }, [periods]);

  if (!activeGroupId) {
    return <div className={styles.placeholder}>{t("periods.selectGroup")}</div>;
  }

  function handleFabClick() {
    if (newestPeriod) {
      requestExpandPeriod(newestPeriod.id);
      addClientRow(newestPeriod.id);
    } else if (activeGroupId) {
      addPeriod(activeGroupId);
    }
  }

  return (
    <div className={styles.list}>
      {periods.length === 0 && (
        <div className={styles.placeholder}>{t("periods.empty")}</div>
      )}
      {periods.map((p) => (
        <Fragment key={p.id}>
          {yearBreaks.has(p.id) && <YearDivider year={yearBreaks.get(p.id)!} />}
          <PeriodCard periodId={p.id} />
        </Fragment>
      ))}

      <button className={styles.fab} type="button" onClick={handleFabClick}>
        <FixedLabel k={newestPeriod ? "periods.newCustomer" : "periods.newPeriod"} />
      </button>
    </div>
  );
}
