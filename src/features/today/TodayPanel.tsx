import { useMemo, useState } from "react";
import { useAppStore } from "../../app/store";
import { formatDateForRange, startOfDay } from "../../shared/lib/dates";
import { getTodayEntries } from "../../shared/lib/today";
import { STATUS_LABEL } from "../../shared/lib/statuses";
import { looksLikeUrl } from "../../shared/lib/url";
import { useBackToClose } from "../../shared/hooks/useBackToClose";
import { useOpenClientInEdit } from "../navigation/useOpenClientInEdit";
import { ChevronBadge } from "../../shared/ui/ChevronBadge";
import styles from "./Today.module.css";
import { intlTag, useT } from "../../i18n";
import { FixedLabel } from "../../i18n/FixedLabel";

const DAY_MS = 86_400_000;

function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

function dayLabel(day: Date, today: Date, t: ReturnType<typeof useT>): string {
  const diff = Math.round((startOfDay(day).getTime() - startOfDay(today).getTime()) / DAY_MS);
  if (diff === 0) return t("today.title");
  if (diff === -1) return t("today.yesterday");
  if (diff === 1) return t("today.tomorrow");
  return day.toLocaleDateString(intlTag(), { weekday: "long" });
}

/** Full-screen overview of who is working on a given day, per group. */
export function TodayPanel({ onClose }: { onClose: () => void }) {
  const t = useT();
  const groups = useAppStore((s) => s.groups);
  const periods = useAppStore((s) => s.periods);
  const clientRows = useAppStore((s) => s.clientRows);
  const openClientInEdit = useOpenClientInEdit();
  const today = useMemo(() => startOfDay(new Date()), []);
  const [day, setDay] = useState(today);
  useBackToClose(true, onClose);

  const entries = useMemo(
    () => getTodayEntries(groups, periods, clientRows, day),
    [groups, periods, clientRows, day]
  );
  const total = entries.reduce((n, e) => n + e.items.length, 0);
  const isToday = startOfDay(day).getTime() === today.getTime();

  return (
    <div className={styles.panel} role="dialog" aria-label={t("today.title")}>
      <div className={styles.head}>
        <button type="button" className={styles.close} onClick={onClose} aria-label={t("common.close")}>
          ✕
        </button>
        <div className={styles.dateNav}>
          <button type="button" className={`${styles.arrow} ${styles.arrowBack}`} onClick={() => setDay((d) => addDays(d, -1))} aria-label={t("today.previousDay")}>
            <ChevronBadge open={false} />
          </button>
          <button type="button" className={styles.dateBtn} onClick={() => setDay(today)} aria-label={t("today.backToToday")} disabled={isToday}>
            <div className={styles.dayName}>{dayLabel(day, today, t)}</div>
            <div className={styles.dayDate}>{formatDateForRange(day)}</div>
          </button>
          <button type="button" className={styles.arrow} onClick={() => setDay((d) => addDays(d, 1))} aria-label={t("today.nextDay")}>
            <ChevronBadge open={false} />
          </button>
        </div>
      </div>

      <div className={styles.body}>
        {total === 0 && <div className={styles.empty}>{t("today.empty")}</div>}
        {entries.map(({ group, items }) => (
          <section key={group.id} className={styles.group}>
            <h3 className={styles.groupTitle}>
              {group.name} <span className={styles.groupCount}>{items.length}</span>
            </h3>
            {items.map(({ row, period }) => (
              <div key={row.id} className={isToday ? `${styles.card} ${styles.cardNow}` : styles.card}>
                <div className={styles.nameRow}>
                  <span className={styles.name}>{row.customer.trim() || t("common.client")}</span>
                  {row.status !== "none" && (
                    <span className={styles[`status_${row.status}`]}>{STATUS_LABEL[row.status]}</span>
                  )}
                </div>
                <div className={styles.meta}>
                  {t("common.days", { count: row.visitDays && row.visitDays > 1 ? row.visitDays : 1 })}
                  {!looksLikeUrl(row.city) && row.city.trim() ? ` · ${row.city.trim()}` : ""}
                </div>
                {row.comment.trim() && <div className={styles.comment}>✎ {row.comment.trim()}</div>}
                <div className={styles.actions}>
                  {looksLikeUrl(row.city) && (
                    <a className={styles.action} href={row.city.trim()} target="_blank" rel="noopener noreferrer" aria-label={t("today.openMaps")}>
                      {t("today.maps")}
                    </a>
                  )}
                  <button
                    type="button"
                    className={styles.action}
                    onClick={() => {
                      onClose();
                      openClientInEdit({ rowId: row.id, periodId: period.id, groupId: group.id, groupArchived: group.archived });
                    }}
                  >
                    <FixedLabel k="today.edit" />
                  </button>
                </div>
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
