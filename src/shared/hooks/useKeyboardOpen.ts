import { useEffect, useState } from "react";

function isTextField(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag !== "INPUT") return (el as HTMLElement).isContentEditable === true;
  const type = (el as HTMLInputElement).type;
  return !["button", "checkbox", "radio", "submit", "reset", "file", "range", "color", "image"].includes(type);
}

/**
 * True while a text field has focus — on a phone that means the on-screen
 * keyboard is up, so floating buttons should get out of the way.
 */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(() => typeof document !== "undefined" && isTextField(document.activeElement));
  useEffect(() => {
    const onIn = (e: FocusEvent) => setOpen(isTextField(e.target as Element));
    const onOut = () => setOpen(false);
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => {
      document.removeEventListener("focusin", onIn);
      document.removeEventListener("focusout", onOut);
    };
  }, []);
  return open;
}
