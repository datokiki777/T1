import { useEffect, useRef } from "react";

/**
 * Android/browser "Back" closes the topmost open panel instead of leaving
 * the app.
 *
 * While a collapsible thing is open (the Overview card, a picker, a modal…)
 * it owns one extra history entry. Pressing Back pops that entry and we
 * close the most recently opened panel — so nested panels unwind one at a
 * time. Closing a panel from the UI pops its entry again, so the history
 * never grows and Back still exits the app when nothing is open.
 */

interface Entry {
  close: () => void;
}

const stack: Entry[] = [];
/** popstate events caused by our own history.back() — to be ignored. */
let ownPops = 0;
/** Entries left in history because a non-topmost panel closed from the UI. */
let orphans = 0;
let listening = false;

function onPopState() {
  if (ownPops > 0) {
    ownPops -= 1;
    return;
  }
  const top = stack.pop();
  if (top) {
    top.close();
    return;
  }
  if (orphans > 0) orphans -= 1;
}

function ensureListener() {
  if (listening || typeof window === "undefined") return;
  window.addEventListener("popstate", onPopState);
  listening = true;
}

export function useBackToClose(open: boolean, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    if (!open) return;
    ensureListener();
    const entry: Entry = { close: () => closeRef.current() };
    stack.push(entry);
    window.history.pushState({ backToClose: true }, "");

    return () => {
      const index = stack.indexOf(entry);
      // Already removed → it was closed by the Back button itself.
      if (index === -1) return;
      const wasTop = index === stack.length - 1;
      stack.splice(index, 1);
      if (wasTop) {
        ownPops += 1;
        window.history.back();
      } else {
        orphans += 1;
      }
    };
  }, [open]);
}

/** Tests only: forget panels/history bookkeeping left over from a previous test. */
export function resetBackToCloseForTests(): void {
  stack.length = 0;
  ownPops = 0;
  orphans = 0;
}
