import { describe, expect, it } from "vitest";

/**
 * Guard: visible UI text must come from t("…"), not be typed into JSX.
 * Heuristic on purpose (catches the usual mistakes: text between tags and
 * text in placeholder/title/aria-label attributes). Language-neutral things
 * (numbers, symbols, emoji, brand initials) are not flagged.
 */
describe("no hard-coded UI text", () => {
  const files = import.meta.glob(["../**/*.tsx", "!../**/*.test.tsx"], { eager: true, query: "?raw", import: "default" }) as Record<string, string>;

  const TEXT_BETWEEN_TAGS = />\s*([A-Za-z][A-Za-z ,.'’!?:+/%&-]{2,})\s*</g;
  const TEXT_ATTRIBUTE = /\b(?:placeholder|title|aria-label|alt)="([A-Za-z][^"]*)"/g;

  it("finds no English text typed straight into JSX", () => {
    const offenders: string[] = [];
    for (const [path, source] of Object.entries(files)) {
      const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      for (const re of [TEXT_BETWEEN_TAGS, TEXT_ATTRIBUTE]) {
        re.lastIndex = 0;
        for (const m of code.matchAll(re)) {
          // `a < b && c > d` style expressions and generics are not JSX text.
          if (/[=&|(){};]|\w\.\w/.test(m[0].slice(1, -1))) continue;
          offenders.push(`${path}: ${m[1].trim()}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
