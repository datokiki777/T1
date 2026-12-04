import styles from "./ChevronBadge.module.css";

/**
 * The "this folds open" cue used on every collapsible card: a white arrow
 * in a round blue badge. Points right when folded and turns 90° (down)
 * when open; the badge brightens while open.
 */
export function ChevronBadge({ open, className }: { open: boolean; className?: string }) {
  return (
    <span
      className={[styles.badge, open && styles.open, className].filter(Boolean).join(" ")}
      aria-hidden="true"
      data-testid="chevron-badge"
    >
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" strokeLinejoin="miter">
        <path d="M3.5 12h16.5M13 5l7 7-7 7" />
      </svg>
    </span>
  );
}
