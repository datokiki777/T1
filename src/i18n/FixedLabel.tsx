import { useLayoutEffect, useRef, useState } from "react";
import { getLocale, tEn, useT, type TranslationKey } from "./index";
import { reportLabel } from "./abbreviations";
import styles from "./FixedLabel.module.css";

type Params = Record<string, string | number>;
const BLEED = 6;

/**
 * A label that always takes exactly the room the ENGLISH text takes, in
 * whatever font the device uses. English is rendered invisibly as a size
 * template; the translated text sits inside that box and, if it is longer,
 * is cut and ends with a single "." — so no language can ever resize a
 * button or card. To fix a clipped word, shorten that translation.
 */
export function FixedLabel({ k, params }: { k: TranslationKey; params?: Params }) {
  const t = useT();
  const full = t(k, params);
  const en = tEn(k, params);
  const isEnglish = getLocale() === "en" || full === en;
  const boxRef = useRef<HTMLSpanElement>(null);
  const ghostRef = useRef<HTMLSpanElement>(null);
  const localRef = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(full);

  useLayoutEffect(() => {
    if (isEnglish) {
      setShown(full);
      return;
    }
    const fit = () => {
      const ghost = ghostRef.current;
      const local = localRef.current;
      if (!ghost || !local) return;
      // The box may bleed into the button padding (BLEED px each side).
      // offsetWidth = layout width: unaffected by CSS transforms (scale) on parents.
      const max = ghost.offsetWidth + BLEED * 2;
      const cs = getComputedStyle(local);
      const ctx = document.createElement("canvas").getContext("2d");
      if (!ctx) return setShown(full);
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const width = (s: string) => ctx.measureText(s).width;
      let out = full;
      if (width(full) > max) {
        let n = full.length;
        while (n > 1 && width(full.slice(0, n).trimEnd() + ".") > max) n--;
        out = full.slice(0, n).trimEnd() + ".";
      }
      reportLabel(getLocale(), k, full, out);
      setShown(out);
    };
    fit();
    void document.fonts?.ready.then(fit);
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [full, en, isEnglish, k]);

  if (isEnglish) return <>{full}</>;
  return (
    <span ref={boxRef} className={styles.box} data-fixed-label lang="en">
      <span ref={ghostRef} className={styles.ghost} aria-hidden="true" lang="en">
        {en}
      </span>
      <span ref={localRef} className={styles.local} lang={getLocale()}>
        {shown}
      </span>
    </span>
  );
}
