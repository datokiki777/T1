import { Fragment, useMemo } from "react";
import { useAppStore } from "../../app/store";
import {
  computeGroupFinancials,
  computeStatusCounts,
  formatMoney,
} from "../../shared/lib/calc";
import {
  sortGroupsByLatestPeriod,
  sortPeriodsByDate,
} from "../../shared/lib/dates";
import { getRowsForPeriod } from "../../shared/lib/entityLookup";
import type { ClientRow, Group, Period } from "../../shared/types/domain";
import { getYearBreaks } from "../../shared/lib/yearMarks";
import { YearDivider } from "../../shared/ui/YearMarks";
import styles from "./ReviewList.module.css";
import { COUNTED_STATUSES } from "../../shared/lib/statuses";
import { useScopedGroups } from "../navigation/useScopedGroups";
import { ReviewPeriodCard } from "./ReviewPeriodCard";
import { useT } from "../../i18n";

export function ReviewList() {
  const t = useT();
  const workspace = useAppStore((s) => s.workspace);
  const scope = useAppStore((s) => s.totalsScope);
  const allPeriods = useAppStore((s) => s.periods);
  const clientRows = useAppStore((s) => s.clientRows);
  const { scopedGroups } = useScopedGroups();
  // Newest-working group first, longest-idle last.
  const groupsToShow = useMemo(
    () => sortGroupsByLatestPeriod(scopedGroups, allPeriods),
    [scopedGroups, allPeriods]
  );

  if (groupsToShow.length === 0) {
    const emptyMessage =
      workspace === "archive"
        ? scope === "current"
          ? t("review.empty.archiveCurrent")
          : t("review.empty.archiveAll")
        : scope === "current"
          ? t("review.empty.activeCurrent")
          : t("review.empty.activeAll");

    return (
      <div className={styles.emptyCard}>
        <div className={styles.emptyIcon}>📭</div>
        <div className={styles.emptyTitle}>{emptyMessage}</div>
        <div className={styles.emptyHint}>{t("review.empty.hint")}</div>
      </div>
    );
  }

  return (
    <div className={styles.list}>
      {groupsToShow.map((group) => (
        <ReviewGroupCard
          key={group.id}
          group={group}
          periods={sortPeriodsByDate(allPeriods.filter((p) => p.groupId === group.id))}
          clientRows={clientRows}
        />
      ))}
    </div>
  );
}

const BADGE_CLASS: Record<(typeof COUNTED_STATUSES)[number], string> = {
  unpaid: styles.badgeUnpaidStatus,
  done: styles.badgeDone,
  fail: styles.badgeFail,
  fixed: styles.badgeFixed,
  wrong: styles.badgeWrong,
};

function ReviewGroupCard({
  group,
  periods,
  clientRows,
}: {
  group: Group;
  periods: Period[];
  clientRows: ClientRow[];
}) {
  const t = useT();
  const groupRows = useMemo(
    () => clientRows.filter((r) => periods.some((p) => p.id === r.periodId)),
    [clientRows, periods]
  );

  const financials = useMemo(
    () => computeGroupFinancials(group, periods, clientRows),
    [group, periods, clientRows]
  );
  const statusCounts = useMemo(() => computeStatusCounts(groupRows), [groupRows]);
  const yearBreaks = useMemo(() => getYearBreaks(periods), [periods]);

  return (
    <section className={styles.groupCard}>
      <div className={styles.groupToggle}>
        <div className={styles.groupHeadMain}>
          <h3 className={styles.groupTitle}>
            {group.name}
            {group.archived && " 📦"}
          </h3>
          <div className={styles.groupMeta}>
            {t("review.periods", { count: periods.length })} • {t("review.rows", { count: groupRows.length })}
          </div>
        </div>
        <div className={styles.groupBadges}>
          {COUNTED_STATUSES.map(
            (st) => statusCounts[st] > 0 && (
              <span key={st} className={BADGE_CLASS[st]}>{statusCounts[st]}</span>
            )
          )}
        </div>
      </div>

      <div className={styles.groupBody}>
        <div className={styles.groupKpis}>
          <div className={`${styles.kpi} ${styles.kpiGross}`}>
            <div className={styles.kpiLabel}>{t("money.amount")}</div>
              <div className={styles.kpiValue}><span className="js-money">{formatMoney(financials.amount)}</span></div>
            </div>
            <div className={`${styles.kpi} ${styles.kpiNet}`}>
              <div className={styles.kpiLabel}>{t("money.expense")}</div>
              <div className={styles.kpiValue}><span className="js-money">{formatMoney(financials.expense)}</span></div>
            </div>
            <div className={`${styles.kpi} ${styles.kpiMy}`}>
              <div className={styles.kpiLabel}>{t("money.myEur")}</div>
              <div className={styles.kpiValue}><span className="js-money">{formatMoney(financials.myEur)}</span></div>
            </div>
          </div>

          {periods.length === 0 && <div className={styles.hint}>{t("review.noPeriods")}</div>}

          {periods.map((period) => (
            <Fragment key={period.id}>
              {yearBreaks.has(period.id) && <YearDivider year={yearBreaks.get(period.id)!} />}
              <ReviewPeriodCard
                period={period}
                rows={getRowsForPeriod(clientRows, period.id)}
                group={group}
                groupPeriods={periods}
                allRows={clientRows}
              />
            </Fragment>
          ))}
        </div>
    </section>
  );
}
