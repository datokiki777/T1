import { useState } from "react";
import { useKeyboardOpen } from "../../shared/hooks/useKeyboardOpen";
import { TodayPanel } from "./TodayPanel";
import styles from "./Today.module.css";

/** Floating "Today" button (bottom-left). Rendered by App in Review mode only;
 * hides while the on-screen keyboard is up. Opens the day overview. */
export function TodayButton() {
  const [open, setOpen] = useState(false);
  const keyboard = useKeyboardOpen();
  return (
    <>
      {!keyboard && !open && (
        <button type="button" className={styles.fab} onClick={() => setOpen(true)} aria-label="Today">
          📅 Today
        </button>
      )}
      {open && <TodayPanel onClose={() => setOpen(false)} />}
    </>
  );
}
