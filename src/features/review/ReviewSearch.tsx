import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useAppStore } from "../../app/store";
import {
  buildSearchIndex,
  searchIndex,
  highlightParts,
  visitDisplayParts,
  type SearchIndexItem,
} from "../../shared/lib/search";
import { useOpenClientInEdit } from "../navigation/useOpenClientInEdit";
import { confirmDialog } from "../../shared/modal/modalStore";
import { looksLikeUrl } from "../../shared/lib/url";
import { YearBadge, YearDivider } from "../../shared/ui/YearMarks";
import { olderYearOrNull } from "../../shared/lib/yearMarks";
import { formatChangedAt, recentlyChanged } from "../../shared/lib/recentChanges";
import { findWorkerGroups } from "../../shared/lib/workerSearch";
import type { StatusCounts } from "../../shared/types/domain";
import styles from "./ReviewSearch.module.css";
import { STATUS_LABEL, COUNTED_STATUSES } from "../../shared/lib/statuses";
import { useBackToClose } from "../../shared/hooks/useBackToClose";
import { getLocale, useT } from "../../i18n";
import { FixedLabel } from "../../i18n/FixedLabel";

function Highlighted({ text, query }: { text: string; query: string }) {
  const parts = highlightParts(text, query);
  return (
    <>
      {parts.map((p, i) =>
        p.match ? <mark key={i} className={styles.mark}>{p.text}</mark> : <span key={i}>{p.text}</span>
      )}
    </>
  );
}

const COUNT_PILL_CLASS: Record<(typeof COUNTED_STATUSES)[number], string> = {
  unpaid: styles.countUnpaid,
  done: styles.countDone,
  fail: styles.countFail,
  fixed: styles.countFixed,
  wrong: styles.countWrong,
};

function CountPills({ counts, large }: { counts: StatusCounts; large?: boolean }) {
  useT(); // re-render on language change (labels are read lazily)
  const COUNT_PILLS = COUNTED_STATUSES.map((key) => ({
    key,
    label: STATUS_LABEL[key],
    className: COUNT_PILL_CLASS[key],
  }));
  return (
    <div className={large ? styles.countPillsLarge : styles.countPills}>
      {COUNT_PILLS.map(({ key, label, className }) => (
        <span
          key={key}
          className={`${styles.countPill} ${className}${counts[key] === 0 ? ` ${styles.countZero}` : ""}`}
        >
          {label} {counts[key]}
        </span>
      ))}
    </div>
  );
}

function SearchResultCard({
  item,
  query,
  onOpen,
  changedAt,
}: {
  item: SearchIndexItem;
  query: string;
  onOpen: (item: SearchIndexItem) => void;
  /** Formatted last-edit time; shown only in the "Last 5" list. */
  changedAt?: string;
}) {
  const t = useT();
  return (
    <button
      type="button"
      className={styles.resultCard}
      onClick={() => onOpen(item)}
    >
      <div className={styles.resultHead}>
        <span className={styles.customer}>
          {item.groupArchived && "📦 "}
          <Highlighted text={item.customer || t("common.client")} query={query} />
        </span>
        {item.status !== "none" && (
          <span className={styles[`status_${item.status}`]}>{STATUS_LABEL[item.status]}</span>
        )}
      </div>
      <div className={styles.resultMeta}>
        <span>
          <b>{t("search.group")}</b> {item.groupArchived && "📦 "}
          {item.groupName}
        </span>
        <span>
          <b>{t("search.period")}</b> {item.from} → {item.to}{" "}
          <YearBadge year={olderYearOrNull(item.year)} />
        </span>
        {item.visit && (
          <span>
            <b>{t("search.visit")}</b>{" "}
            {visitDisplayParts(item, query).map((part, i) =>
              part.match ? (
                <mark key={i} className={styles.mark}>{part.text}</mark>
              ) : (
                <span key={i}>{part.text}</span>
              )
            )}
          </span>
        )}
        <span>
          <b>{t("search.city")}</b>{" "}
          {looksLikeUrl(item.city) ? (
            // A real <a> here would be invalid HTML — resultCard
            // (the ancestor) is itself a <button>, and interactive
            // content can't nest inside a button. A span + explicit
            // window.open gets the same "open in a new tab" result
            // without that problem.
            <span
              role="link"
              tabIndex={0}
              className={styles.cityLink}
              aria-label={t("review.openMaps")}
              onClick={(e) => {
                e.stopPropagation();
                window.open(item.city.trim(), "_blank", "noopener,noreferrer");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.stopPropagation();
                  e.preventDefault();
                  window.open(item.city.trim(), "_blank", "noopener,noreferrer");
                }
              }}
            >
              {t("review.openInMaps")}
            </span>
          ) : (
            <Highlighted text={item.city || "—"} query={query} />
          )}
        </span>
        <span>
          <b>{t("money.amount")}:</b> <span className="js-money">{item.amount}</span>
        </span>
        <span>
          <b>{t("money.expense")}:</b> <span className="js-money">{item.expense}</span>
        </span>
      </div>
      {changedAt && (
        <div className={styles.changedAt}>
          <b>{t("search.changed")}</b> {changedAt}
        </div>
      )}
      {item.comment && (
        <div className={styles.comment}>
          <Highlighted text={item.comment} query={query} />
        </div>
      )}
    </button>
  );
}

export function ReviewSearch() {
  const t = useT();
  const [query, setQuery] = useState("");
  const [recentOpen, setRecentOpen] = useState(false);
  const [workerModalOpen, setWorkerModalOpen] = useState(false);
  useBackToClose(workerModalOpen, () => setWorkerModalOpen(false));
  const wrapRef = useRef<HTMLDivElement>(null);

  const groups = useAppStore((s) => s.groups);
  const periods = useAppStore((s) => s.periods);
  const clientRows = useAppStore((s) => s.clientRows);
  const openClientInEdit = useOpenClientInEdit();

  // The index holds translated text (visit "3 days"), so it is rebuilt when the language changes.
  const locale = getLocale();
  const index = useMemo(() => {
    void locale;
    return buildSearchIndex(groups, periods, clientRows);
  }, [groups, periods, clientRows, locale]);
  const results = useMemo(() => searchIndex(index, query), [index, query]);
  const recent = useMemo(() => recentlyChanged(index), [index]);
  // The typed text is also tried as a worker name against group names
  // (active and archived) — informational only, see workerSearch.ts.
  const workerResult = useMemo(
    () => findWorkerGroups(query, groups, periods, clientRows),
    [query, groups, periods, clientRows]
  );

  // Never leave the worker summary open (or ready to pop back open) once
  // the typed text changes or is cleared.
  useEffect(() => {
    setWorkerModalOpen(false);
  }, [query]);

  // Click outside the search box clears it, matching the old app's pointerdown handler.
  useEffect(() => {
    function handlePointerDown(e: PointerEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setQuery("");
        setRecentOpen(false);
      }
    }
    document.addEventListener("pointerdown", handlePointerDown, { passive: true });
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setQuery("");
      setRecentOpen(false);
    }
  }

  async function handleOpenInEdit(item: SearchIndexItem) {
    if (!(await confirmDialog(t("search.confirmOpen")))) return;
    setQuery("");
    setRecentOpen(false);
    openClientInEdit({
      rowId: item.rowId,
      periodId: item.periodId,
      groupId: item.groupId,
      groupArchived: item.groupArchived,
    });
  }

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <div className={styles.searchRow}>
        <div className={styles.inputWrap}>
          <input
            className={query ? styles.searchInput : `${styles.searchInput} ${styles.withIcon}`}
            type="text"
            placeholder={t("search.placeholder")}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setRecentOpen(false);
            }}
            onKeyDown={handleKeyDown}
            autoComplete="off"
          />
          {!query && (
            <span className={styles.searchIcon} aria-hidden="true" data-testid="search-icon">
              🔍
            </span>
          )}
        </div>
        <button
          type="button"
          className={recentOpen ? `${styles.recentBtn} ${styles.recentBtnOn}` : styles.recentBtn}
          aria-pressed={recentOpen}
          onClick={() => {
            setQuery("");
            setRecentOpen((v) => !v);
          }}
        >
          <FixedLabel k="search.recent" />
        </button>
      </div>

      {query.trim() && (
        <div className={styles.results}>
          {workerResult && (
            <button
              type="button"
              className={styles.workerCard}
              onClick={() => setWorkerModalOpen(true)}
            >
              <span className={styles.workerIcon} aria-hidden="true">👷</span>
              <span className={styles.workerText}>
                <b>{t("search.worker", { name: query.trim() })}</b>
                <span className={styles.workerHint}>
                  {t("search.worker.groups", { count: workerResult.groups.length })}
                </span>
              </span>
            </button>
          )}
          {results.length === 0 && !workerResult && <div className={styles.empty}>{t("search.none")}</div>}
          {results.map((item, i) => (
            <Fragment key={item.rowId}>
            {i > 0 && item.year !== null && item.year !== results[i - 1].year && <YearDivider year={item.year} />}
            <SearchResultCard item={item} query={query} onOpen={handleOpenInEdit} />
            </Fragment>
          ))}
        </div>
      )}

      {recentOpen && !query.trim() && (
        <div className={styles.results}>
          {recent.length === 0 && <div className={styles.empty}>{t("search.recent.none")}</div>}
          {recent.map((item) => (
            <SearchResultCard
              key={item.rowId}
              item={item}
              query=""
              onOpen={handleOpenInEdit}
              changedAt={formatChangedAt(item.updatedAt)}
            />
          ))}
        </div>
      )}

      {workerModalOpen && workerResult && (
        <div className={styles.workerOverlay} onClick={() => setWorkerModalOpen(false)}>
          <div
            className={styles.workerModalCard}
            role="dialog"
            aria-label={t("search.worker.title")}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.workerModalTitle}>👷 {query.trim()}</div>
            <div className={styles.workerGroups}>
              {workerResult.groups.map(({ group, counts }) => (
                <div key={group.id} className={styles.workerGroupRow}>
                  <div className={styles.workerGroupName}>
                    {group.archived && "📦 "}
                    {group.name}
                  </div>
                  <CountPills counts={counts} />
                </div>
              ))}
            </div>
            <div className={styles.workerTotal}>
              <div className={styles.workerTotalLabel}>{t("search.worker.total", { count: workerResult.clients })}</div>
              <CountPills counts={workerResult.totals} large />
            </div>
            <div className={styles.workerNote}>
              {t("search.worker.note")}
            </div>
            <button type="button" className={styles.workerClose} onClick={() => setWorkerModalOpen(false)}>
              <FixedLabel k="common.close" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
