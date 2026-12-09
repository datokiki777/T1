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
/** Called when Back is pressed with no panel open (see useDoubleBackToExit). */
let rootBack: (() => void) | null = null;
/** The bottom guard entry is pushed once per page load. */
let guardPushed = false;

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
  if (orphans > 0) {
    orphans -= 1;
    return;
  }
  // Nothing of ours is open: this Back hit the bottom guard entry.
  rootBack?.();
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
  rootBack = null;
  guardPushed = false;
}

const EXIT_WINDOW_MS = 2000;

/**
 * "Press Back again to exit": the app keeps one guard entry at the bottom of
 * the history. The first Back with nothing open only shows a hint (and puts
 * the guard back); a second Back within two seconds really leaves the app.
 * Panels opened with useBackToClose stack above the guard, so they still
 * close first.
 */
export function useDoubleBackToExit(enabled: boolean, onHint: () => void) {
  const hintRef = useRef(onHint);
  hintRef.current = onHint;

  useEffect(() => {
    if (!enabled) return;
    ensureListener();
    // Chrome skips history entries added before the person has touched the page
    // ("back trap" protection), so the guard is added on the first real tap, not at load.
    const addGuard = () => {
      if (guardPushed) return;
      guardPushed = true;
      window.history.pushState({ rootGuard: true }, "");
    };
    const gestures = ["pointerup", "keydown"] as const;
    const onGesture = () => {
      addGuard();
      gestures.forEach((g) => window.removeEventListener(g, onGesture, true));
    };
    if (!guardPushed) gestures.forEach((g) => window.addEventListener(g, onGesture, true));
    let armed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    rootBack = () => {
      if (armed) {
        armed = false;
        clearTimeout(timer);
        ownPops += 1;
        window.history.back(); // the guard is already gone: this leaves the app
        return;
      }
      armed = true;
      window.history.pushState({ rootGuard: true }, "");
      hintRef.current();
      timer = setTimeout(() => {
        armed = false;
      }, EXIT_WINDOW_MS);
    };
    return () => {
      gestures.forEach((g) => window.removeEventListener(g, onGesture, true));
      rootBack = null;
      clearTimeout(timer);
    };
  }, [enabled]);
}
