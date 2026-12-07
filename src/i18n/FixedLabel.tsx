import { useLayoutEffect, useRef, useState } from "react";
import { getLocale, tEn, useT, type TranslationKey } from "./index";
import { reportLabel } from "./abbreviations";
import styles from "./FixedLabel.module.css";

type Params = Record<string, string | number>;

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
  const [bleed, setBleed] = useState(0);

  useLayoutEffect(() => {
    if (isEnglish) {
      setShown(full);
      return;
    }
    const fit = () => {
      const ghost = ghostRef.current;
      const local = localRef.current;
      const box = boxRef.current;
      if (!ghost || !local || !box) return;
      // The text may use the padding of the control it sits in (minus a small
      // margin), so e.g. a pill with 14px side padding gives its word more room.
      const host = box.parentElement;
      const hcs = host ? getComputedStyle(host) : null;
      const pad = hcs ? Math.min(parseFloat(hcs.paddingLeft) || 0, parseFloat(hcs.paddingRight) || 0) : 0;
      const room = Math.max(0, Math.floor(pad - 4));
      setBleed(room);
      // offsetWidth = layout width: unaffected by CSS transforms (scale) on parents.
      const max = ghost.offsetWidth + room * 2;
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
      <span ref={localRef} className={styles.local} lang={getLocale()} style={{ left: -bleed, right: -bleed }}>
        {shown}
      </span>
    </span>
  );
}
