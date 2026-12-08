import { describe, expect, it } from "vitest";
import { ka } from "./locales/ka";
import { getHandGlossary } from "./index";

/**
 * Guards the "Abbreviations" window: a short form written into a
 * translation must also be explained in the glossary (next to the
 * dictionary), and the glossary must not keep entries nobody uses.
 */
describe("ka abbreviations glossary", () => {
  const glossary = getHandGlossary("ka");
  const values = Object.values(ka as Record<string, string>);
  const text = values.join("\n");

  it("every glossary entry is still used in a translation", () => {
    const stale = glossary.filter((g) => !g.shown.split(/\s+/).every((part) => text.includes(part)));
    expect(stale.map((g) => g.shown)).toEqual([]);
  });

  it("every short form in a translation has a glossary entry", () => {
    // Short form = a short word (up to 5 letters) ending in "." or a Georgian word of up to 2 letters
    // glued to a number/placeholder (e.g. "{n}კვ"). Real short words are listed.
    // Whole words that merely end a sentence ("აქვს.") are not abbreviations.
    const REAL_WORDS = new Set(["და", "ან", "არ", "თუ", "კი", "რა", "მე", "შენ", "აქვს.", "არის.", "კვირა.", "რჩება.", "ჰგავს.", "ჯამი.", "შედის.", "თვეში."]);
    const known = glossary.map((g) => g.shown);
    const covered = (tok: string) => known.some((k) => k === tok || k.split(/\s+/).includes(tok));
    const unexplained = new Set<string>();
    for (const v of values) {
      for (const raw of v.replace(/\{[^}]*\}/g, (m) => ` ${m} `).split(/\s+/)) {
        const tok = raw.replace(/^[^\p{L}{]+|[,;:!?)]+$/gu, "");
        if (!tok || tok.startsWith("{")) continue;
        const georgian = /^[Ⴀ-ჿ.-]+$/.test(tok);
        if (!georgian) continue;
        const isDotted = tok.endsWith(".") && tok.replace(/[.-]/g, "").length <= 5;
        if (isDotted && !REAL_WORDS.has(tok) && !covered(tok)) unexplained.add(tok);
      }
      // "{n}კვ"-style: placeholder directly followed by a short Georgian suffix
      for (const m of v.matchAll(/\}([Ⴀ-ჿ]{1,3})(?![Ⴀ-ჿ])/g)) {
        if (!REAL_WORDS.has(m[1]!) && !covered(m[1]!)) unexplained.add(m[1]!);
      }
    }
    expect([...unexplained], "add these to kaGlossary").toEqual([]);
  });
});
