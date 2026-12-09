import { getOldYearLabel } from "../lib/yearMarks";
import type { Period } from "../types/domain";
import styles from "./YearMarks.module.css";

/** A thin line with the year, shown where a new year starts in a period list. */
export function YearDivider({ year }: { year: number }) {
  return (
    <div className={styles.divider} role="separator" aria-label={String(year)} data-testid="year-divider">
      <i />
      <span>{year}</span>
      <i />
    </div>
  );
}

/** A faint capsule with the year, for periods that are not from the current year. */
export function YearChip({ period }: { period: Pick<Period, "fromDate"> }) {
  return <YearBadge year={getOldYearLabel(period)} />;
}

/** The same capsule from a year number; renders nothing for null. */
export function YearBadge({ year }: { year: number | null }) {
  if (year === null) return null;
  return (
    <span className={styles.chip} data-testid="year-chip">
      {year}
    </span>
  );
}
