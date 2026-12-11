import { useEffect, useMemo, useState } from "react";
import { useAppStore } from "../../app/store";
import { formatMoney } from "../../shared/lib/calc";
import { formatCurrency } from "../../shared/lib/money";
import { formatDateForRange, formatMonthKey, formatPeriodDate } from "../../shared/lib/dates";
import { useOpenClientInEdit } from "../navigation/useOpenClientInEdit";
import { useOverviewData } from "./useOverviewData";
import { CarStatsView } from "./CarStatsView";
import type { DoneStatus } from "../../shared/types/domain";
import styles from "./OverviewSection.module.css";
import { STATUS_LABEL, COUNTED_STATUSES } from "../../shared/lib/statuses";
import { useBackToClose } from "../../shared/hooks/useBackToClose";
import { ChevronBadge } from "../../shared/ui/ChevronBadge";
import { useT } from "../../i18n";
import { FixedLabel } from "../../i18n/FixedLabel";

// CSS class pair (idle/active) for each status's badge button.
// Views of the period card under the stats. Add a view = one entry here plus
// its render branch below.
const PERIOD_MODES = [
  { id: "group", labelKey: "overview.modeGroup" },
  { id: "car", labelKey: "overview.modeCar" },
] as const;
type PeriodMode = (typeof PERIOD_MODES)[number]["id"];

const BADGE_CLASS: Record<(typeof COUNTED_STATUSES)[number], { idle: string; active: string }> = {
  unpaid: { idle: styles.badgeUnpaid, active: styles.badgeUnpaidActive },
  done: { idle: styles.badgeDone, active: styles.badgeDoneActive },
  fail: { idle: styles.badgeFail, active: styles.badgeFailActive },
  fixed: { idle: styles.badgeFixed, active: styles.badgeFixedActive },
  wrong: { idle: styles.badgeWrong, active: styles.badgeWrongActive },
};

export function OverviewSection() {
  const t = useT();
  const currencySymbol = useAppStore((s) => s.settings.currencySymbol);
  const {
    scope,
    setScope,
    workspace,
    activeGroupId,
    scopedRows,
    grand,
    statusCounts,
    min,
    max,
    clientsCount,
    duration,
    setMonthIndex,
    currentMonthKey,
    monthTotals,
    canGoPrev,
    canGoNext,
    periodById,
    groupById,
    commentedRows,
    commentedStatusCounts,
  } = useOverviewData();

  const money = (n: number) => (
    <span className="js-money">{formatCurrency(formatMoney(n), currencySymbol)}</span>
  );

  const [collapsed, setCollapsed] = useState(true);
  // Not persisted on purpose: the card always opens on the group view.
  const [periodMode, setPeriodMode] = useState<PeriodMode>("group");
  const [carKeySel, setCarKeySel] = useState<string | null>(null);
  useBackToClose(!collapsed, () => setCollapsed(true));

  // --- Clicking a Done/Fail/Fixed/Wrong badge drills down into the
  // matching clients, scrollable, click-through to Edit mode. ---
  const [statusFilter, setStatusFilter] = useState<DoneStatus | null>(null);
  const openClientInEdit = useOpenClientInEdit();

  const filteredRows = useMemo(() => {
    if (!statusFilter) return [];
    return scopedRows.filter((r) => r.status === statusFilter);
  }, [scopedRows, statusFilter]);

  function toggleStatusFilter(status: DoneStatus) {
    setStatusFilter((prev) => (prev === status ? null : status));
    setCommentsFilter(null);
  }

  // --- Comments widget: same "4 status-colored badges, click to filter"
  // shape as the Done/Fail/Fixed/Wrong row above, but scoped to clients
  // that also have a non-empty comment. ---
  const [commentsFilter, setCommentsFilter] = useState<DoneStatus | null>(null);
  const filteredCommentedRows = useMemo(() => {
    if (!commentsFilter) return [];
    return commentedRows.filter((r) => r.status === commentsFilter);
  }, [commentedRows, commentsFilter]);

  function toggleCommentsFilter(status: DoneStatus) {
    setCommentsFilter((prev) => (prev === status ? null : status));
    setStatusFilter(null);
  }

  useBackToClose(statusFilter !== null || commentsFilter !== null, () => {
    setStatusFilter(null);
    setCommentsFilter(null);
  });

  useEffect(() => {
    setStatusFilter(null);
    setCommentsFilter(null);
  }, [scope, workspace, activeGroupId]);

  function handleClientClick(rowId: string) {
    const row = scopedRows.find((r) => r.id === rowId);
    if (!row) return;
    const period = periodById.get(row.periodId);
    if (!period) return;
    const group = groupById.get(period.groupId);
    if (!group) return;
    openClientInEdit({
      rowId: row.id,
      periodId: period.id,
      groupId: group.id,
      groupArchived: group.archived,
    });
  }

  return (
    <section className={styles.card}>
      <div className={styles.head}>
        <button
          type="button"
          className={styles.titleBtn}
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
        >
          <ChevronBadge open={!collapsed} />
          <span className={styles.title}><FixedLabel k="overview.title" /></span>
        </button>
        <div className={styles.toggle}>
          <button
            className={scope === "current" ? styles.toggleBtnActive : styles.toggleBtn}
            onClick={() => setScope("current")}
          >
            <FixedLabel k="overview.current" />
          </button>
          <button
            className={scope === "all" ? styles.toggleBtnActive : styles.toggleBtn}
            onClick={() => setScope("all")}
          >
            <FixedLabel k="overview.all" />
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
      <div className={styles.grid}>
        <div className={`${styles.kpi} ${styles.kpiGross}`}>
          <div className={styles.label}>{t("money.amount")}</div>
          <div className={styles.value}>{money(grand.amount)}</div>
        </div>
        <div className={`${styles.kpi} ${styles.kpiNet}`}>
          <div className={styles.label}>{t("money.expense")}</div>
          <div className={styles.value}>{money(grand.expense)}</div>
        </div>
        <div className={`${styles.kpi} ${styles.kpiMy}`}>
          <div className={styles.label}>{t("money.myEur")}</div>
          <div className={styles.value}>{money(grand.myEur)}</div>
        </div>
      </div>

      <div className={styles.pillRow}>
        <span className={styles.pill}>
          <span>{t("overview.unpaid")}</span>
          <b>{money(grand.unpaid)}</b>
        </span>
        <span className={styles.pill}>
          <span>{t("overview.income")}</span>
          <b>{money(grand.income)}</b>
        </span>
      </div>
      {grand.undatedRows > 0 && (
        <div className={styles.filteredEmpty}>
          {t("overview.undated", { count: grand.undatedRows })}
        </div>
      )}

      <div className={styles.statusRow}>
        <span>{t("overview.statusesT1")}</span>
        <div className={styles.badges}>
          {COUNTED_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              className={statusFilter === st ? BADGE_CLASS[st].active : BADGE_CLASS[st].idle}
              onClick={() => toggleStatusFilter(st)}
              aria-pressed={statusFilter === st}
            >
              {statusCounts[st]}
            </button>
          ))}
        </div>
      </div>

      {statusFilter && (
        <div className={styles.filteredList} role="list" aria-label={t("overview.statusClients", { status: STATUS_LABEL[statusFilter] })}>
          {filteredRows.length === 0 && (
            <div className={styles.filteredEmpty}>{t("overview.noStatusClients", { status: STATUS_LABEL[statusFilter] })}</div>
          )}
          {filteredRows.map((row) => {
            const period = periodById.get(row.periodId);
            const group = period ? groupById.get(period.groupId) : undefined;
            return (
              <button
                key={row.id}
                type="button"
                role="listitem"
                className={styles.filteredItem}
                onClick={() => handleClientClick(row.id)}
              >
                <span className={styles.filteredName}>{row.customer.trim() || t("common.client")}</span>
                <span className={styles.filteredMeta}>
                  {group?.name ?? "—"} · {period ? `${formatPeriodDate(period.fromDate)} → ${formatPeriodDate(period.toDate)}` : "—"}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className={styles.statusRow}>
        <span>{t("overview.comments")}</span>
        <div className={styles.badges}>
          {COUNTED_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              className={commentsFilter === st ? BADGE_CLASS[st].active : BADGE_CLASS[st].idle}
              onClick={() => toggleCommentsFilter(st)}
              aria-pressed={commentsFilter === st}
            >
              {commentedStatusCounts[st]}
            </button>
          ))}
        </div>
      </div>

      {commentsFilter && (
        <div
          className={styles.filteredList}
          role="list"
          aria-label={t("overview.statusCommented", { status: STATUS_LABEL[commentsFilter] })}
        >
          {filteredCommentedRows.length === 0 && (
            <div className={styles.filteredEmpty}>{t("overview.noStatusCommented", { status: STATUS_LABEL[commentsFilter] })}</div>
          )}
          {filteredCommentedRows.map((row) => {
            const period = periodById.get(row.periodId);
            const group = period ? groupById.get(period.groupId) : undefined;
            return (
              <button
                key={row.id}
                type="button"
                role="listitem"
                className={styles.filteredItem}
                onClick={() => handleClientClick(row.id)}
              >
                <span className={styles.filteredName}>{row.customer.trim() || t("common.client")}</span>
                <span className={styles.filteredComment}>{row.comment}</span>
                <span className={styles.filteredMeta}>
                  {group?.name ?? "—"} · {period ? `${formatPeriodDate(period.fromDate)} → ${formatPeriodDate(period.toDate)}` : "—"}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className={styles.periodCard}>
        <div className={styles.modeRow}>
        <div className={`${styles.toggle} ${styles.modeToggle}`}>
          {PERIOD_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={periodMode === m.id ? styles.toggleBtnActive : styles.toggleBtn}
              aria-pressed={periodMode === m.id}
              onClick={() => setPeriodMode(m.id)}
            >
              <FixedLabel k={m.labelKey} />
            </button>
          ))}
        </div>
        {periodMode === "car" && (
          <span className={styles.modeTitle}>
            <FixedLabel k="overview.carTotal" />
          </span>
        )}
        </div>

        {periodMode === "group" ? (
          <>
            <div className={styles.dateBox}>
              <div className={styles.dateRow}>
                <span className={styles.dateLabel}>{t("overview.workingPeriod")}</span>
                <span className={styles.dateBadges}>
                  <span className={styles.durationBadge}>
                    {duration ? t("overview.duration", { months: duration.months, days: duration.days }) : "—"}
                  </span>
                  <span className={styles.durationBadge}>{t("overview.clientsCount", { count: clientsCount })}</span>
                </span>
              </div>
              <div className={styles.dateValue}>
                {min && max ? `${formatDateForRange(min)} → ${formatDateForRange(max)}` : "—"}
              </div>
            </div>

            <div className={styles.monthly}>
              <div className={styles.monthlyHead}>
                <span>{t("overview.monthly")}</span>
                <div className={styles.monthNav}>
                  <button
                    disabled={!canGoPrev}
                    onClick={() => setMonthIndex((i) => (i !== null ? i - 1 : i))}
                    aria-label={t("overview.prevMonth")}
                  >
                    ‹
                  </button>
                  <span>{formatMonthKey(currentMonthKey)}</span>
                  <button
                    disabled={!canGoNext}
                    onClick={() => setMonthIndex((i) => (i !== null ? i + 1 : i))}
                    aria-label={t("overview.nextMonth")}
                  >
                    ›
                  </button>
                </div>
              </div>
              <div className={styles.monthlyGrid}>
                <div className={styles.monthRow}>
                  <span>{t("overview.monthAmount")}</span>
                  <b>{money(monthTotals.amount)}</b>
                </div>
                <div className={styles.monthRow}>
                  <span>{t("overview.monthExpense")}</span>
                  <b>{money(monthTotals.expense)}</b>
                </div>
                <div className={styles.monthRow}>
                  <span>{t("overview.monthMyEur")}</span>
                  <b>{money(monthTotals.myEur)}</b>
                </div>
                <div className={styles.monthRow}>
                  <span>{t("overview.monthUnpaid")}</span>
                  <b>{money(monthTotals.unpaid)}</b>
                </div>
                <div className={styles.monthRow}>
                  <span>{t("overview.monthSalary")}</span>
                  <b>{money(monthTotals.salary)}</b>
                </div>
                <div className={styles.monthRow}>
                  <span>{t("overview.monthIncome")}</span>
                  <b>{money(monthTotals.income)}</b>
                </div>
              </div>
            </div>
          </>
        ) : (
          <CarStatsView selectedKey={carKeySel} onSelect={setCarKeySel} money={money} />
        )}
      </div>
        </>
      )}
    </section>
  );
}
